import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:https";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import type { Plugin } from "vite";

const lanIps = () =>
	Object.values(networkInterfaces())
		.flatMap((list) => list ?? [])
		.filter((a) => a.family === "IPv4" && !a.internal)
		.map((a) => a.address)
		.sort();

/** 自己署名の証明書。IP アドレスが変わったときと、期限が近いときだけ作り直す */
const certificate = (dir: string, ips: string[]) => {
	const [key, cert, names] = ["key.pem", "cert.pem", "names.txt"].map((f) => join(dir, f));
	const san = ["DNS:localhost", "IP:127.0.0.1", ...ips.map((ip) => `IP:${ip}`)].join(",");
	const isFresh = () => {
		try {
			execFileSync("openssl", ["x509", "-checkend", "86400", "-noout", "-in", cert], { stdio: "ignore" });
			return true;
		} catch {
			return false;
		}
	};
	if (!existsSync(names) || readFileSync(names, "utf8") !== san || !isFresh()) {
		mkdirSync(dir, { recursive: true });
		execFileSync("openssl", [
			"req", "-x509", "-newkey", "rsa:2048", "-nodes", "-sha256", "-days", "365",
			"-keyout", key, "-out", cert, "-subj", "/CN=metronome dev",
			"-addext", `subjectAltName=${san}`, "-addext", "extendedKeyUsage=serverAuth",
		], { stdio: "ignore" });
		writeFileSync(names, san);
	}
	return { key: readFileSync(key), cert: readFileSync(cert) };
};

/**
 * `vite --host` のとき、いつもの http に加えて、同じ画面を https でも開けるようにする（ポートは http の番号 + 1000）。
 * スマホの傾きの値は、https で開かないと届かない
 */
export const devHttps = (): Plugin => ({
	name: "dev-https",
	apply: "serve",
	configureServer(server) {
		const http = server.httpServer;
		if (!http || !server.config.server.host) return;
		http.once("listening", () => {
			const address = http.address();
			if (!address || typeof address === "string") return;
			const port = address.port + 1000;
			const ips = lanIps();
			const { logger } = server.config;
			try {
				const https = createServer(certificate(join(server.config.cacheDir, "../.dev-https"), ips), server.middlewares);
				// 保存したらすぐ反映する仕組み（HMR）の通信も、もとのサーバーに渡す
				https.on("upgrade", (req, socket, head) => http.emit("upgrade", req, socket, head));
				https.on("error", (e) => logger.warn(`https: ${e.message}`));
				https.listen(port, () => {
					for (const ip of ips) logger.info(`  ➜  スマホ用:  https://${ip}:${port}/`);
				});
				http.once("close", () => {
					https.close();
					https.closeAllConnections();
				});
			} catch (e) {
				logger.warn(`https を開けませんでした: ${(e as Error).message}`);
			}
		});
	},
});
