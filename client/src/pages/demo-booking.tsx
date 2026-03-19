import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CheckCircle2, Calendar, Mail, Users, MapPin, AlertCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface DemoBooking {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  systemType: string;
  roofArea: string;
  preferredDate: string;
  message: string;
}

export default function DemoBookingPage() {
  const [formData, setFormData] = useState<DemoBooking>({
    name: "",
    email: "",
    phone: "",
    address: "",
    city: "",
    systemType: "",
    roofArea: "",
    preferredDate: "",
    message: "",
  });

  const [bookingSuccess, setBookingSuccess] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const { toast } = useToast();

  const demoMutation = useMutation({
    mutationFn: async (data: DemoBooking) => {
      // In a real app, this would call an API endpoint
      // For now, we'll just simulate a successful booking
      return new Promise((resolve) => {
        setTimeout(() => {
          resolve({ success: true, message: "Demo request submitted successfully" });
        }, 1000);
      });
    },
    onSuccess: () => {
      setBookingSuccess(true);
      setShowSuccess(true);
      toast({
        title: "Demo Request Submitted!",
        description: "Our team will contact you within 24 hours.",
      });

      // Reset form after success
      setTimeout(() => {
        setFormData({
          name: "",
          email: "",
          phone: "",
          address: "",
          city: "",
          systemType: "",
          roofArea: "",
          preferredDate: "",
          message: "",
        });
        setShowSuccess(false);
      }, 3000);
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to submit demo request. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleChange = (field: keyof DemoBooking, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (
      !formData.name ||
      !formData.email ||
      !formData.phone ||
      !formData.city ||
      !formData.systemType
    ) {
      toast({
        title: "Validation Error",
        description: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      toast({
        title: "Invalid Email",
        description: "Please enter a valid email address",
        variant: "destructive",
      });
      return;
    }

    demoMutation.mutate(formData);
  };

  return (
    <div className="space-y-8 py-8 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold">Request a Free Solar Demo</h1>
        <p className="text-muted-foreground mt-2">
          Our solar experts will visit your property, assess your roof, calculate your potential
          savings, and answer all your questions. Completely free and obligation-free!
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-5 w-5" />
              Quick Visit
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Schedule a 30-minute site assessment at your convenience
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-5 w-5" />
              Expert Advice
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Get personalized recommendations from certified solar engineers
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Mail className="h-5 w-5" />
              Direct Contact
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">
              Our team will contact you within 24 hours to confirm
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Book Your Free Demo</CardTitle>
          <CardDescription>
            Fill in your details and our team will contact you shortly to schedule a visit
          </CardDescription>
        </CardHeader>
        <CardContent>
          {showSuccess && bookingSuccess ? (
            <div className="py-12 text-center space-y-4">
              <CheckCircle2 className="h-16 w-16 text-success mx-auto" />
              <div>
                <h3 className="text-xl font-bold">Demo Request Confirmed!</h3>
                <p className="text-sm text-muted-foreground mt-2">
                  We'll contact you at {formData.email} or {formData.phone} within 24 hours.
                </p>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Personal Information */}
                <div className="md:col-span-2">
                  <h3 className="font-semibold mb-4">Personal Information</h3>
                </div>

                <div>
                  <Label htmlFor="name">Full Name *</Label>
                  <Input
                    id="name"
                    placeholder="John Doe"
                    value={formData.name}
                    onChange={(e) => handleChange("name", e.target.value)}
                    data-testid="input-demo-name"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="email">Email Address *</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="john@example.com"
                    value={formData.email}
                    onChange={(e) => handleChange("email", e.target.value)}
                    data-testid="input-demo-email"
                    required
                  />
                </div>

                <div>
                  <Label htmlFor="phone">Phone Number *</Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    data-testid="input-demo-phone"
                    required
                  />
                </div>

                {/* Location */}
                <div className="md:col-span-2">
                  <h3 className="font-semibold mb-4">Property Location</h3>
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="address">Address</Label>
                  <Input
                    id="address"
                    placeholder="123 Main Street"
                    value={formData.address}
                    onChange={(e) => handleChange("address", e.target.value)}
                    data-testid="input-demo-address"
                  />
                </div>

                <div>
                  <Label htmlFor="city">City *</Label>
                  <Input
                    id="city"
                    placeholder="Delhi"
                    value={formData.city}
                    onChange={(e) => handleChange("city", e.target.value)}
                    data-testid="input-demo-city"
                    required
                  />
                </div>

                {/* System Preferences */}
                <div className="md:col-span-2">
                  <h3 className="font-semibold mb-4">System Preferences</h3>
                </div>

                <div>
                  <Label htmlFor="systemType">System Type You're Interested In *</Label>
                  <Select value={formData.systemType} onValueChange={(value) => handleChange("systemType", value)}>
                    <SelectTrigger id="systemType" data-testid="select-system-type">
                      <SelectValue placeholder="Select system type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="essential">Essential (1-2 kWp)</SelectItem>
                      <SelectItem value="standard">Standard (3-4 kWp)</SelectItem>
                      <SelectItem value="high-load">High Load (5-6 kWp)</SelectItem>
                      <SelectItem value="commercial">Commercial (7-10 kWp)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <Label htmlFor="roofArea">Estimated Roof Area (sq. ft.)</Label>
                  <Input
                    id="roofArea"
                    type="number"
                    placeholder="500"
                    value={formData.roofArea}
                    onChange={(e) => handleChange("roofArea", e.target.value)}
                    data-testid="input-demo-roof-area"
                  />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="preferredDate">Preferred Date for Visit</Label>
                  <Input
                    id="preferredDate"
                    type="date"
                    value={formData.preferredDate}
                    onChange={(e) => handleChange("preferredDate", e.target.value)}
                    data-testid="input-demo-date"
                  />
                </div>

                <div className="md:col-span-2">
                  <Label htmlFor="message">Additional Message (Optional)</Label>
                  <textarea
                    id="message"
                    placeholder="Tell us about your specific needs or questions..."
                    value={formData.message}
                    onChange={(e) => handleChange("message", e.target.value)}
                    className="w-full h-24 px-3 py-2 text-sm border rounded-md border-input bg-background"
                    data-testid="input-demo-message"
                  />
                </div>
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-lg p-4 flex gap-3">
                <AlertCircle className="h-5 w-5 text-blue-600 dark:text-blue-400 mt-0.5 shrink-0" />
                <div className="text-sm text-blue-900 dark:text-blue-200">
                  <p className="font-semibold mb-1">Your Privacy Matters</p>
                  <p>
                    We respect your privacy. Your information will only be used to schedule your demo
                    and provide solar solutions. No spam, guaranteed!
                  </p>
                </div>
              </div>

              <Button
                type="submit"
                disabled={demoMutation.isPending}
                className="w-full"
                data-testid="button-submit-demo"
              >
                {demoMutation.isPending ? "Submitting..." : "Request Free Demo"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>

      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="text-base">What Happens Next?</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3">
            <li className="flex gap-3">
              <span className="font-semibold text-muted-foreground min-w-fit">Step 1:</span>
              <span className="text-sm">Our team reviews your request and confirms availability</span>
            </li>
            <li className="flex gap-3">
              <span className="font-semibold text-muted-foreground min-w-fit">Step 2:</span>
              <span className="text-sm">
                We contact you via email or phone to schedule the demo at your convenience
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-semibold text-muted-foreground min-w-fit">Step 3:</span>
              <span className="text-sm">
                Our solar expert visits your property for a 30-minute assessment
              </span>
            </li>
            <li className="flex gap-3">
              <span className="font-semibold text-muted-foreground min-w-fit">Step 4:</span>
              <span className="text-sm">
                Receive a customized quote with savings estimate and subsidy information
              </span>
            </li>
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
