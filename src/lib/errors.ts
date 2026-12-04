export class AppError extends Error {
  readonly code: string;
  readonly status: number;
  readonly messageBn: string;
  readonly messageEn: string;

  constructor(opts: { code: string; status: number; messageBn: string; messageEn: string }) {
    super(opts.messageEn);
    this.name = "AppError";
    this.code = opts.code;
    this.status = opts.status;
    this.messageBn = opts.messageBn;
    this.messageEn = opts.messageEn;
  }
}
