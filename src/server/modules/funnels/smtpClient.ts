import net from "node:net";
import tls from "node:tls";

export interface SmtpSendOptions {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  pass: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  unsubscribeUrl: string;
}

class SmtpLineReader {
  private buffer = "";
  private waiters: Array<(line: string) => void> = [];

  constructor(private readonly socket: net.Socket | tls.TLSSocket) {
    socket.on("data", (chunk: Buffer) => {
      this.buffer += chunk.toString("utf8");
      this.drain();
    });
  }

  private drain() {
    while (this.waiters.length > 0) {
      const idx = this.buffer.indexOf("\r\n");
      if (idx === -1) break;
      const line = this.buffer.slice(0, idx);
      this.buffer = this.buffer.slice(idx + 2);
      const resolve = this.waiters.shift()!;
      resolve(line);
    }
  }

  async readResponse(): Promise<{ code: number; lines: string[] }> {
    const lines: string[] = [];
    while (true) {
      const line = await new Promise<string>((resolve) => {
        this.waiters.push(resolve);
        this.drain();
      });
      lines.push(line);
      if (line.length >= 4 && line[3] === " ") {
        return { code: Number(line.slice(0, 3)), lines };
      }
      if (line.length === 3) {
        return { code: Number(line), lines };
      }
    }
  }
}

async function sendCommand(
  socket: net.Socket | tls.TLSSocket,
  reader: SmtpLineReader,
  cmd: string,
  expectedCodes: number[]
): Promise<{ code: number; lines: string[] }> {
  socket.write(`${cmd}\r\n`);
  const resp = await reader.readResponse();
  if (!expectedCodes.includes(resp.code)) {
    throw new Error(`SMTP error on "${cmd.split(" ")[0]}": ${resp.lines.join(" | ")}`);
  }
  return resp;
}

export async function sendViaSmtp(opts: SmtpSendOptions): Promise<void> {
  const timeoutMs = 15_000;
  let socket: net.Socket | tls.TLSSocket = opts.secure
    ? tls.connect({ host: opts.host, port: opts.port, servername: opts.host })
    : net.connect({ host: opts.host, port: opts.port });

  socket.setTimeout(timeoutMs, () => {
    socket.destroy(new Error("SMTP connection timeout"));
  });

  await new Promise<void>((resolve, reject) => {
    socket.once("error", reject);
    socket.once(opts.secure ? "secureConnect" : "connect", () => resolve());
  });

  let reader = new SmtpLineReader(socket);
  const greeting = await reader.readResponse();
  if (greeting.code !== 220) {
    socket.destroy();
    throw new Error(`Unexpected SMTP greeting: ${greeting.lines.join(" ")}`);
  }

  await sendCommand(socket, reader, "EHLO clipstudio.local", [250]);

  if (!opts.secure && opts.port === 587) {
    await sendCommand(socket, reader, "STARTTLS", [220]);
    socket = tls.connect({ socket, servername: opts.host });
    reader = new SmtpLineReader(socket);
    await sendCommand(socket, reader, "EHLO clipstudio.local", [250]);
  }

  if (opts.user && opts.pass) {
    const authToken = Buffer.from(`\0${opts.user}\0${opts.pass}`, "utf8").toString("base64");
    await sendCommand(socket, reader, `AUTH PLAIN ${authToken}`, [235]);
  }

  await sendCommand(socket, reader, `MAIL FROM:<${opts.from}>`, [250]);
  await sendCommand(socket, reader, `RCPT TO:<${opts.to}>`, [250, 251]);
  await sendCommand(socket, reader, "DATA", [354]);

  const boundary = `cs_${Date.now().toString(36)}`;
  const safeBody = [
    `From: ${opts.from}`,
    `To: ${opts.to}`,
    `Subject: ${opts.subject.replace(/[\r\n]/g, " ")}`,
    `MIME-Version: 1.0`,
    `List-Unsubscribe: <${opts.unsubscribeUrl}>`,
    `List-Unsubscribe-Post: List-Unsubscribe=One-Click`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    `Content-Type: text/plain; charset="utf-8"`,
    "",
    opts.text,
    "",
    `--${boundary}`,
    `Content-Type: text/html; charset="utf-8"`,
    "",
    opts.html,
    "",
    `--${boundary}--`,
    ".",
  ]
    .join("\r\n")
    .replace(/\r\n\.(?!\r\n)/g, "\r\n..");

  socket.write(`${safeBody}\r\n`);
  const dataResp = await reader.readResponse();
  if (dataResp.code !== 250) {
    socket.destroy();
    throw new Error(`SMTP DATA rejected: ${dataResp.lines.join(" ")}`);
  }

  socket.write("QUIT\r\n");
  socket.end();
}
