import { Badge } from "@/components/ui/badge";
import { DELIVERY_LABELS, STATUS_LABELS, type DeliveryStatus, type LeadStatus } from "@/lib/constants";
import { cn } from "@/lib/utils";

export const STATUS_STYLES: Record<LeadStatus, string> = {
  NEW: "bg-blue-100 text-blue-800",
  CONTACTED: "bg-amber-100 text-amber-900",
  PURCHASED: "bg-green-100 text-green-800",
  LOST: "bg-red-100 text-red-800",
};

const DELIVERY_STYLES: Record<DeliveryStatus, string> = {
  PENDING: "bg-slate-100 text-slate-700",
  PROCESSING: "bg-indigo-100 text-indigo-800",
  SENT: "bg-green-100 text-green-800",
  FAILED: "bg-red-100 text-red-800",
  SKIPPED: "bg-amber-100 text-amber-900",
};

export const StatusBadge = ({ status, className }: { status: LeadStatus; className?: string }) => (
  <Badge className={cn(STATUS_STYLES[status], className)}>{STATUS_LABELS[status]}</Badge>
);

export const DeliveryBadge = ({ status }: { status: DeliveryStatus }) => (
  <Badge className={DELIVERY_STYLES[status]}>{DELIVERY_LABELS[status]}</Badge>
);
