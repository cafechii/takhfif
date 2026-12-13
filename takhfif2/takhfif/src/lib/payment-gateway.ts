import crypto from "crypto";

export interface InitiatePaymentInput {
  orderNumber: string;
  amount: number;
  idempotencyKey: string;
}

export interface InitiatePaymentResult {
  gatewayName: string;
  gatewayRef: string;
  signature: string;
}

export interface VerifyPaymentInput {
  gatewayRef: string;
  expectedAmount: number;
  outcome: "success" | "failed";
  signature: string;
}

export interface VerifyPaymentResult {
  verified: boolean;
  gatewayTxId?: string;
  cardMasked?: string;
  errorMessage?: string;
}

export interface RefundPaymentInput {
  gatewayRef: string;
  amount: number;
}

export interface RefundPaymentResult {
  succeeded: boolean;
  gatewayRefundRef: string;
}

export interface PaymentGateway {
  readonly name: string;
  initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult>;
  verify(input: VerifyPaymentInput): Promise<VerifyPaymentResult>;
  refund(input: RefundPaymentInput): Promise<RefundPaymentResult>;
  signRef(gatewayRef: string, amount: number): string;
}

const GATEWAY_SECRET =
  process.env.PAYMENT_GATEWAY_SECRET || "eyvan-abstract-gateway-hmac-key-2026";

class SandboxShetabGateway implements PaymentGateway {
  readonly name = "sandbox_shetab";

  signRef(gatewayRef: string, amount: number): string {
    return crypto
      .createHmac("sha256", GATEWAY_SECRET)
      .update(`${gatewayRef}:${amount}`)
      .digest("hex")
      .slice(0, 24);
  }

  async initiate(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
    const gatewayRef = `SHTB-${crypto.randomBytes(6).toString("hex").toUpperCase()}`;
    const signature = this.signRef(gatewayRef, input.amount);
    return {
      gatewayName: this.name,
      gatewayRef,
      signature,
    };
  }

  async verify(input: VerifyPaymentInput): Promise<VerifyPaymentResult> {
    const expectedSig = this.signRef(input.gatewayRef, input.expectedAmount);
    if (input.signature !== expectedSig) {
      return {
        verified: false,
        errorMessage: "امضای دیجیتال درگاه نامعتبر است (جلوگیری از جعل callback).",
      };
    }

    if (input.outcome !== "success") {
      return {
        verified: false,
        errorMessage: "تراکنش توسط خریدار لغو شد یا در درگاه ناموفق بود.",
      };
    }

    const txId = `RRN-${Date.now().toString().slice(-8)}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    return {
      verified: true,
      gatewayTxId: txId,
      cardMasked: "۶۰۳۷-۹۹**-****-۴۸۲۱",
    };
  }

  async refund(input: RefundPaymentInput): Promise<RefundPaymentResult> {
    const refundRef = `RFD-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    void input;
    return {
      succeeded: true,
      gatewayRefundRef: refundRef,
    };
  }
}

export const paymentGateway: PaymentGateway = new SandboxShetabGateway();
