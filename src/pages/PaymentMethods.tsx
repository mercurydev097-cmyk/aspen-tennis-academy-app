import { useState } from "react";
import { Check, CreditCard, Lock, Plus, Trash2 } from "lucide-react";
import { Button } from "../components/ui/Button";
import { Card } from "../components/ui/Card";
import { Input } from "../components/ui/Input";
import { ScreenHeader } from "../components/layout/ScreenHeader";
import { useAppState } from "../context/AppState";
import { cn } from "../lib/utils";

function brandOf(num: string) {
  const n = num.replace(/\D/g, "");
  if (n.startsWith("4")) return "Visa";
  if (/^5[1-5]/.test(n) || /^2[2-7]/.test(n)) return "Mastercard";
  if (/^3[47]/.test(n)) return "Amex";
  if (n.startsWith("6")) return "Discover";
  return "Card";
}

export function PaymentMethods() {
  const { cards, defaultCard, addCard, removeCard, setDefaultCard } = useAppState();
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [num, setNum] = useState("");
  const [exp, setExp] = useState("");
  const [cvc, setCvc] = useState("");

  const digits = num.replace(/\D/g, "");
  const valid = digits.length >= 13 && /^\d{2}\/\d{2}$/.test(exp) && cvc.length >= 3;

  const save = () => {
    if (!valid) return;
    addCard({ brand: brandOf(digits), last4: digits.slice(-4), exp });
    setNum(""); setExp(""); setCvc(""); setAdding(false);
  };

  return (
    <div className="px-6 pb-8 pt-10">
      <ScreenHeader title="Payment Methods" subtitle="Cards saved for faster checkout." />

      {cards.length === 0 && !adding && (
        <div className="flex flex-col items-center rounded-3xl bg-ink-100 px-6 py-10 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-white">
            <CreditCard size={22} className="text-navy-900" />
          </div>
          <p className="mt-4 text-[16px] font-bold text-navy-900">No payment method yet</p>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-500">
            Add a card to book in one tap. You can also pay by bank account (ACH) at checkout.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2.5">
        {cards.map((card) => {
          const isDefault = defaultCard?.id === card.id;
          return (
            <Card key={card.id} className={cn("border p-4", isDefault ? "border-navy-900" : "border-ink-100")}>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-12 items-center justify-center rounded-md bg-navy-900">
                  <CreditCard size={16} className="text-white" />
                </div>
                <div className="flex-1">
                  <p className="text-[14px] font-medium text-navy-900">{card.brand} ending in {card.last4}</p>
                  <p className="text-[12px] text-ink-500">Expires {card.exp}{isDefault ? " · Default" : ""}</p>
                </div>
                {isDefault ? (
                  <Check size={18} className="text-pine-600" />
                ) : (
                  <button onClick={() => setDefaultCard(card.id)} className="text-[12px] font-semibold text-pine-600">Set default</button>
                )}
                <button onClick={() => setConfirmId(card.id)} aria-label="Remove card" className="ml-1 flex h-8 w-8 items-center justify-center rounded-full text-ink-400 hover:bg-ink-100">
                  <Trash2 size={15} />
                </button>
              </div>
              {confirmId === card.id && (
                <div className="mt-3 rounded-xl bg-red-50 p-3">
                  <p className="text-[12.5px] text-red-700">
                    Remove this card?{isDefault && cards.length > 1 ? " Your next card becomes the default." : ""}{cards.length === 1 ? " You will need to add a payment method before your next booking." : ""}
                  </p>
                  <div className="mt-2.5 flex gap-2">
                    <button onClick={() => setConfirmId(null)} className="flex-1 rounded-lg bg-white py-2 text-[12.5px] font-semibold text-navy-900">Keep</button>
                    <button onClick={() => { removeCard(card.id); setConfirmId(null); }} className="flex-1 rounded-lg bg-red-600 py-2 text-[12.5px] font-semibold text-white">Remove</button>
                  </div>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {adding ? (
        <Card className="mt-5 p-4">
          <p className="mb-3 text-[14px] font-bold text-navy-900">Add a card</p>
          <div className="flex flex-col gap-3">
            <Input label="Card number" inputMode="numeric" placeholder="1234 5678 9012 3456" value={num} onChange={(e) => setNum(e.target.value.replace(/[^\d ]/g, "").slice(0, 23))} />
            <div className="grid grid-cols-2 gap-3">
              <Input label="Expiry" placeholder="MM/YY" value={exp} onChange={(e) => {
                const d = e.target.value.replace(/\D/g, "").slice(0, 4);
                setExp(d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d);
              }} />
              <Input label="CVC" inputMode="numeric" placeholder="123" value={cvc} onChange={(e) => setCvc(e.target.value.replace(/\D/g, "").slice(0, 4))} />
            </div>
          </div>
          <p className="mt-3 flex items-center gap-1.5 text-[11.5px] text-ink-500"><Lock size={12} /> Secured by Stripe. We never store your full card number.</p>
          <div className="mt-4 flex gap-2.5">
            <Button variant="secondary" fullWidth onClick={() => setAdding(false)}>Cancel</Button>
            <Button fullWidth disabled={!valid} onClick={save}>Save card</Button>
          </div>
        </Card>
      ) : (
        <Button variant={cards.length ? "secondary" : "primary"} fullWidth className="mt-5" onClick={() => setAdding(true)}>
          <Plus size={16} /> Add Payment Method
        </Button>
      )}
    </div>
  );
}
