export class TicketSpinlock {
  private ticket: number = 0;
  private serving: number = 0;
  private readonly baseDelay: number = 1; // ms
  private readonly maxDelay: number = 64; // ms

  async lock(): Promise<void> {
    const myTicket = this.ticket++;
    let attempt = 0;
    while (this.serving !== myTicket) {
      await this.backoff(attempt);
      attempt++;
    }
  }

  unlock(): void {
    this.serving++;
  }

  private async backoff(attempt: number): Promise<void> {
    const delay = Math.min(this.baseDelay * Math.pow(2, attempt), this.maxDelay);
    const jitter = Math.random() * delay;
    return new Promise(resolve => setTimeout(resolve, jitter));
  }
}
