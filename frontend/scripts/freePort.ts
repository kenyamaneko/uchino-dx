import net from "node:net";

const FIRST_PORT = 25000;
const LAST_PORT = 25099;

export const LOCAL_HOST = "127.0.0.1";

function isPortFree(port: number): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", (error: NodeJS.ErrnoException) => {
      if (error.code === "EADDRINUSE") resolve(false);
      else reject(error);
    });
    server.once("listening", () => server.close(() => resolve(true)));
    server.listen(port, LOCAL_HOST);
  });
}

/** 範囲の中の、使われていないポートのうち、除く指定にないもののいちばん小さい番号を返す。 */
export async function findFreePort(excluded: readonly number[] = []): Promise<number> {
  for (let port = FIRST_PORT; port <= LAST_PORT; port += 1) {
    if (!excluded.includes(port) && (await isPortFree(port))) return port;
  }
  throw new Error(`空いているポートが ${FIRST_PORT} から ${LAST_PORT} の間にありません`);
}
