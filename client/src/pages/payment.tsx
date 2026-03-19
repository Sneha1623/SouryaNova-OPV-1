import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { AlertCircle, CheckCircle2, AlertTriangle, Calendar, Phone, Mail, Building2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

interface SubscriptionTier {
  id: string;
  name: string;
  price: number;
  capacity: string;
  panelCount: string;
  features: string[];
  recommended?: boolean;
}

const SUBSCRIPTION_TIERS: SubscriptionTier[] = [
  {
    id: "essential",
    name: "Essential",
    price: 25000,
    capacity: "1-2 kWp",
    panelCount: "2-4 Panels",
    features: [
      "1-2 BHK coverage",
      "Basic monitoring",
      "Monthly reports",
      "Email support",
      "5-year warranty",
    ],
  },
  {
    id: "standard",
    name: "Standard",
    price: 60000,
    capacity: "3-4 kWp",
    panelCount: "6-8 Panels",
    features: [
      "2-3 BHK coverage",
      "Advanced monitoring",
      "Weekly reports",
      "Priority support",
      "10-year warranty",
      "Includes 1 AC coverage",
    ],
    recommended: true,
  },
  {
    id: "high-load",
    name: "High Load",
    price: 110000,
    capacity: "5-6 kWp",
    panelCount: "10-12 Panels",
    features: [
      "3-4 BHK coverage",
      "Real-time monitoring",
      "Daily reports",
      "Dedicated support",
      "15-year warranty",
      "2-3 ACs + Geyser support",
      "EV charging compatible",
      "N-Type TOPCon panels",
    ],
  },
  {
    id: "commercial",
    name: "Commercial",
    price: 200000,
    capacity: "7-10 kWp",
    panelCount: "14-20 Panels",
    features: [
      "Villa/Office coverage",
      "Enterprise monitoring",
      "Hourly reports",
      "24/7 dedicated support",
      "20-year warranty",
      "Multiple AC support",
      "Advanced analytics",
      "N-Type TOPCon panels",
      "Custom subsidy assistance",
    ],
  },
];

const DEMO_CARD = {
  number: "4532 1234 5678 9010",
  name: "DEMO USER",
  expiry: "12/28",
  cvv: "123",
};

export default function PaymentPage() {
  const [, navigate] = useLocation();
  const [selectedTier, setSelectedTier] = useState<string>("standard");
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [cardDetails, setCardDetails] = useState({
    cardNumber: "",
    name: "",
    expiry: "",
    cvv: "",
  });
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const { toast } = useToast();

  const tier = SUBSCRIPTION_TIERS.find((t) => t.id === selectedTier);

  const handlePaymentClick = () => {
    setPaymentDialogOpen(true);
    setPaymentError("");
  };

  const handleFillDemoDetails = () => {
    setCardDetails({
      cardNumber: DEMO_CARD.number,
      name: DEMO_CARD.name,
      expiry: DEMO_CARD.expiry,
      cvv: DEMO_CARD.cvv,
    });
    toast({ title: "Demo card details filled!" });
  };

  const handlePayment = () => {
    setPaymentError("");

    if (!cardDetails.cardNumber || !cardDetails.name || !cardDetails.expiry || !cardDetails.cvv) {
      setPaymentError("Please fill in all card details");
      return;
    }

    if (cardDetails.cardNumber.replace(/\s/g, "").length !== 16) {
      setPaymentError("Card number must be 16 digits");
      return;
    }

    if (!/^\d{2}\/\d{2}$/.test(cardDetails.expiry)) {
      setPaymentError("Expiry must be in MM/YY format");
      return;
    }

    if (!/^\d{3}$/.test(cardDetails.cvv)) {
      setPaymentError("CVV must be 3 digits");
      return;
    }

    setPaymentSuccess(true);
    toast({
      title: "Payment Successful!",
      description: `${tier?.name} subscription activated for ${tier?.capacity} system`,
    });

    setTimeout(() => {
      setPaymentDialogOpen(false);
      setPaymentSuccess(false);
      setCardDetails({ cardNumber: "", name: "", expiry: "", cvv: "" });
    }, 2000);
  };

  return (
    <div className="space-y-8 py-8">
      <div>
        <h1 className="text-3xl font-bold">Choose Your Solar System</h1>
        <p className="text-muted-foreground mt-2">
          Select the perfect solar installation plan for your needs. All prices include basic
          installation and 5-year minimum warranty.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {SUBSCRIPTION_TIERS.map((tier) => (
          <Card
            key={tier.id}
            className={cn(
              "cursor-pointer transition-all hover-elevate",
              selectedTier === tier.id && "ring-2 ring-primary border-primary"
            )}
            onClick={() => setSelectedTier(tier.id)}
            data-testid={`tier-card-${tier.id}`}
          >
            <CardHeader>
              <div className="flex items-start justify-between">
                <div>
                  <CardTitle className="text-xl">{tier.name}</CardTitle>
                  <CardDescription className="mt-2">{tier.capacity} System</CardDescription>
                </div>
                {tier.recommended && (
                  <Badge className="bg-accent text-accent-foreground">Recommended</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {tier.id === "commercial" ? (
                <>
                  <div className="rounded-md bg-purple-50 dark:bg-purple-950/40 border border-purple-200 dark:border-purple-800 p-3 space-y-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                      <span className="text-sm font-semibold text-purple-800 dark:text-purple-200">Custom Pricing</span>
                    </div>
                    <p className="text-xs text-purple-700 dark:text-purple-300 leading-relaxed">
                      Enterprise plans are custom-quoted after a free site assessment. Contact our team to get started.
                    </p>
                    <div className="pt-1 space-y-1.5 text-xs text-purple-700 dark:text-purple-300">
                      <div className="flex items-center gap-2">
                        <Phone className="h-3 w-3 shrink-0" />
                        <span>Dedicated project manager</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span>Custom quote within 48 hours</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3 w-3 shrink-0" />
                        <span>Free on-site assessment</span>
                      </div>
                    </div>
                  </div>

                  <ul className="space-y-2">
                    {tier.features.map((feature, idx) => (
                      <li key={idx} className="text-sm flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-success mt-0.5 shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    className="w-full mt-4 bg-purple-600 hover:bg-purple-700 text-white"
                    onClick={(e) => {
                      e.stopPropagation();
                      navigate("/demo-booking");
                    }}
                    data-testid="button-book-demo-commercial"
                  >
                    <Calendar className="h-4 w-4 mr-2" />
                    Book a Free Demo
                  </Button>
                </>
              ) : (
                <>
                  <div>
                    <p className="text-3xl font-bold">₹{tier.price.toLocaleString()}</p>
                    <p className="text-sm text-muted-foreground">{tier.panelCount}</p>
                  </div>

                  <ul className="space-y-2">
                    {tier.features.map((feature, idx) => (
                      <li key={idx} className="text-sm flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-success mt-0.5 shrink-0" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>

                  <Button
                    className="w-full mt-4"
                    variant={selectedTier === tier.id ? "default" : "outline"}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedTier(tier.id);
                      handlePaymentClick();
                    }}
                    data-testid={`button-select-tier-${tier.id}`}
                  >
                    {selectedTier === tier.id ? "Continue to Payment" : "Select Plan"}
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Payment Dialog */}
      <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Complete Your Purchase</DialogTitle>
            <DialogDescription>
              Subscribe to {tier?.name} ({tier?.capacity}) - ₹{tier?.price.toLocaleString()}
            </DialogDescription>
          </DialogHeader>

          {paymentSuccess ? (
            <div className="py-8 text-center space-y-4">
              <CheckCircle2 className="h-16 w-16 text-success mx-auto" />
              <div>
                <h3 className="text-xl font-bold">Payment Successful!</h3>
                <p className="text-sm text-muted-foreground mt-2">
                  Your {tier?.name} subscription has been activated.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-6 py-4">
              {/* Demo Card Info Banner */}
              <div className="bg-accent/10 border border-accent/20 rounded-lg p-4 space-y-3">
                <div className="flex items-start gap-2">
                  <AlertCircle className="h-5 w-5 text-accent mt-0.5" />
                  <div className="space-y-2">
                    <p className="font-semibold text-sm">Demo Credentials for Testing</p>
                    <div className="space-y-1 text-xs text-muted-foreground font-mono bg-muted/50 p-2 rounded">
                      <div>Card: {DEMO_CARD.number}</div>
                      <div>Name: {DEMO_CARD.name}</div>
                      <div>Expiry: {DEMO_CARD.expiry}</div>
                      <div>CVV: {DEMO_CARD.cvv}</div>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleFillDemoDetails}
                      className="mt-2"
                      data-testid="button-fill-demo-card"
                    >
                      Auto-fill Demo Card
                    </Button>
                  </div>
                </div>
              </div>

              {/* Card Details Form */}
              <div className="space-y-4">
                <div>
                  <Label htmlFor="card-number">Card Number</Label>
                  <Input
                    id="card-number"
                    placeholder="4532 1234 5678 9010"
                    value={cardDetails.cardNumber}
                    onChange={(e) =>
                      setCardDetails({ ...cardDetails, cardNumber: e.target.value })
                    }
                    maxLength="19"
                    data-testid="input-card-number"
                  />
                </div>

                <div>
                  <Label htmlFor="card-name">Cardholder Name</Label>
                  <Input
                    id="card-name"
                    placeholder="Full Name"
                    value={cardDetails.name}
                    onChange={(e) => setCardDetails({ ...cardDetails, name: e.target.value })}
                    data-testid="input-card-name"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="expiry">Expiry (MM/YY)</Label>
                    <Input
                      id="expiry"
                      placeholder="12/28"
                      value={cardDetails.expiry}
                      onChange={(e) => setCardDetails({ ...cardDetails, expiry: e.target.value })}
                      maxLength="5"
                      data-testid="input-expiry"
                    />
                  </div>
                  <div>
                    <Label htmlFor="cvv">CVV</Label>
                    <Input
                      id="cvv"
                      placeholder="123"
                      type="password"
                      value={cardDetails.cvv}
                      onChange={(e) => setCardDetails({ ...cardDetails, cvv: e.target.value })}
                      maxLength="3"
                      data-testid="input-cvv"
                    />
                  </div>
                </div>

                {paymentError && (
                  <div className="flex items-start gap-2 bg-destructive/10 border border-destructive/20 rounded-lg p-3">
                    <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                    <p className="text-sm text-destructive">{paymentError}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="gap-2">
            {!paymentSuccess && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setPaymentDialogOpen(false)}
                  data-testid="button-cancel-payment"
                >
                  Cancel
                </Button>
                <Button onClick={handlePayment} data-testid="button-confirm-payment">
                  Pay ₹{tier?.price.toLocaleString()}
                </Button>
              </>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
