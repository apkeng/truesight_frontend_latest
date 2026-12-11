/**
 * Razorpay Standard Checkout, pre-filled from the registration form so the
 * payer doesn't type their name, email, phone or college again.
 *
 * The backend creates the order (it holds the API secret). When it answers
 * 503 "not_configured" the caller falls back to the Payment Button.
 */

const BACKEND = (process.env.REACT_APP_BACKEND_URL || "http://localhost:5001").replace(/\/$/, "");
const SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";
const SCRIPT_TIMEOUT_MS = 15000;

export class CheckoutUnavailable extends Error {}

let scriptPromise = null;

/** Loads checkout.js once; a failed load (blocked, offline) can be retried. */
export function loadCheckoutScript() {
  if (window.Razorpay) return Promise.resolve();
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_SRC;
    script.async = true;
    const fail = () => {
      script.remove();
      scriptPromise = null;
      reject(new Error("Couldn't load the secure payment window. Check your connection or turn off ad blockers, then try again."));
    };
    const timer = setTimeout(fail, SCRIPT_TIMEOUT_MS);
    script.onload = () => {
      clearTimeout(timer);
      if (window.Razorpay) resolve();
      else fail();
    };
    script.onerror = () => {
      clearTimeout(timer);
      fail();
    };
    document.body.appendChild(script);
  });
  return scriptPromise;
}

async function postJson(path, body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(`${BACKEND}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json().catch(() => ({}));
    return { res, data };
  } catch {
    throw new Error("Couldn't reach our server. Check your connection and try again.");
  } finally {
    clearTimeout(timer);
  }
}

/** Creates the order for this registration; throws CheckoutUnavailable when
 * checkout isn't set up on the backend. */
export async function createOrder(form, registrationId) {
  const { res, data } = await postJson("/api/payments/razorpay/order", {
    firstName: form.firstName,
    lastName: form.lastName,
    email: form.email,
    phone: form.phone,
    role: form.role,
    university: form.university,
    registrationId: registrationId || "",
  });
  if (res.status === 503 || res.status === 404) throw new CheckoutUnavailable("checkout not configured");
  if (!res.ok || !data.orderId) throw new Error(data.error || "Couldn't start the payment. Please try again.");
  return data;
}

/**
 * Opens checkout for `order` and settles when the payer is done:
 * { outcome: "paid", response } | { outcome: "dismissed" } |
 * { outcome: "failed", reason }. Failed attempts inside the window don't end
 * it (Razorpay lets the payer retry); the last failure reason is reported if
 * they then close it.
 */
export function openCheckout(order) {
  return new Promise((resolve) => {
    let lastFailure = null;
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };
    const rzp = new window.Razorpay({
      key: order.keyId,
      order_id: order.orderId,
      amount: order.amount,
      currency: order.currency,
      name: "TrueSight",
      description: "Monthly subscription",
      prefill: order.prefill,
      notes: order.notes,
      readonly: { email: true, contact: true },
      theme: { color: "#F5C518" },
      retry: { enabled: true },
      handler: (response) => finish({ outcome: "paid", response }),
      modal: {
        confirm_close: true,
        ondismiss: () => finish(lastFailure ? { outcome: "failed", reason: lastFailure } : { outcome: "dismissed" }),
      },
    });
    rzp.on("payment.failed", (resp) => {
      lastFailure = resp?.error?.description || "The payment didn't go through.";
    });
    rzp.open();
  });
}

/** Whether Razorpay's success response is genuine; null if we couldn't tell. */
export async function verifyPayment(response) {
  try {
    const { res, data } = await postJson("/api/payments/razorpay/verify", response);
    return res.ok ? Boolean(data.verified) : null;
  } catch {
    return null;
  }
}
