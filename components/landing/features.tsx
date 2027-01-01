import { BellRing, CalendarClock, CalendarDays, ChartColumn, Check, Columns3, FileSpreadsheet, Flame, GripVertical, ListChecks, Mail, MessageSquareText, PenLine, ReceiptText, UserPlus, Workflow } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { LEAD_STATUSES } from "@/lib/constants";

const Visual = ({ children }: { children: React.ReactNode }) => (
  <div aria-hidden="true" className="flex h-44 flex-col justify-center gap-2.5 bg-indigo-50 px-6 text-sm">
    {children}
  </div>
);
const Row = ({ children }: { children: React.ReactNode }) => <div className="flex items-center gap-2.5 rounded-lg bg-card px-3 py-2 shadow-xs">{children}</div>;

const features = [
  {
    icon: UserPlus,
    title: "Capture every signup",
    text: "One short form checks the details and saves the lead. The same email address can sign up only once.",
    visual: (
      <Visual>
        {["Full name", "Email address", "Phone number"].map((label) => (
          <Row key={label}>
            <Check className="size-4 text-success" /> {label}
          </Row>
        ))}
      </Visual>
    ),
  },
  {
    icon: ListChecks,
    title: "See who needs a call",
    text: "Your team searches the list, opens a lead and changes its status. The numbers on the dashboard follow.",
    visual: (
      <Visual>
        <div className="grid grid-cols-2 gap-3">
          {LEAD_STATUSES.map((status) => (
            <Row key={status}>
              <StatusBadge status={status} className="w-full" />
            </Row>
          ))}
        </div>
      </Visual>
    ),
  },
  {
    icon: BellRing,
    title: "Follow up without thinking about it",
    text: "A welcome email goes out right after signup. A reminder follows 24 hours later, but only if the lead is still New.",
    visual: (
      <Visual>
        <Row>
          <Mail className="size-4 text-primary" /> Welcome email <span className="ml-auto text-muted-foreground">Right away</span>
        </Row>
        <Row>
          <BellRing className="size-4 text-violet" /> Reminder <span className="ml-auto text-muted-foreground">After 24 hours</span>
        </Row>
      </Visual>
    ),
  },
  {
    icon: Columns3,
    title: "Move leads across the board",
    text: "The pipeline shows every lead in its column. Drag a card when something changes, or use the menu on your phone.",
    visual: (
      <Visual>
        <Row><GripVertical className="size-4 text-muted-foreground" /> Marcus Lee <StatusBadge status="CONTACTED" className="ml-auto" /></Row>
        <Row><GripVertical className="size-4 text-muted-foreground" /> Sofia Reyes <StatusBadge status="PURCHASED" className="ml-auto" /></Row>
      </Visual>
    ),
  },
  {
    icon: MessageSquareText,
    title: "Remember every conversation",
    text: "Write a note after each call. The history shows who changed what and when, so anyone can take over.",
    visual: (
      <Visual>
        <Row>Asked for the price list</Row>
        <Row>Changed to Contacted <span className="ml-auto text-muted-foreground">Kim</span></Row>
      </Visual>
    ),
  },
  {
    icon: CalendarClock,
    title: "Know who to call today",
    text: "Give a lead an owner and a follow-up date. The overview lists today's calls and the ones that are late.",
    visual: (
      <Visual>
        <Row>Hannah Pierce <span className="ml-auto font-medium text-amber-800">Today</span></Row>
        <Row>Omar Haddad <span className="ml-auto font-medium text-red-700">Overdue</span></Row>
      </Visual>
    ),
  },
  {
    icon: PenLine,
    title: "Write emails from the lead",
    text: "Pick a saved template and the name fills itself in. Every email stays in the history of the lead.",
    visual: (
      <Visual>
        <Row><Mail className="size-4 text-primary" /> After a call</Row>
        <Row><Mail className="size-4 text-primary" /> Price list</Row>
      </Visual>
    ),
  },
  {
    icon: ChartColumn,
    title: "See what brings in sales",
    text: "Give each lead a value. The reports show your sales by source, campaign and owner, and why leads were lost.",
    visual: (
      <Visual>
        <Row>google <span className="ml-auto font-semibold">$8,400</span></Row>
        <Row>newsletter <span className="ml-auto font-semibold">$3,100</span></Row>
      </Visual>
    ),
  },
  {
    icon: FileSpreadsheet,
    title: "Bring your old list",
    text: "Import a CSV file from Excel or Google Sheets. Wrong lines are listed, and nobody is added twice.",
    visual: (
      <Visual>
        <Row><Check className="size-4 text-success" /> 48 leads added</Row>
        <Row>2 skipped <span className="ml-auto text-muted-foreground">Already there</span></Row>
      </Visual>
    ),
  },
  {
    icon: CalendarDays,
    title: "Let leads book a call",
    text: "People choose a free time right after signing up. Both sides see it in their own time zone, and a reminder goes out 1 hour before.",
    visual: (
      <Visual>
        <Row>Tuesday <span className="ml-auto font-semibold">10:30 AM</span></Row>
        <Row><Check className="size-4 text-success" /> Call booked</Row>
      </Visual>
    ),
  },
  {
    icon: ReceiptText,
    title: "Send quotes they can accept",
    text: "Write a quote in the lead and send the link. When the customer accepts, the lead moves to Purchased by itself.",
    visual: (
      <Visual>
        <Row>Quote 1042 <span className="ml-auto font-semibold">$2,400</span></Row>
        <Row><Check className="size-4 text-success" /> Accepted</Row>
      </Visual>
    ),
  },
  {
    icon: Workflow,
    title: "Set up your own follow-ups",
    text: "Choose a status, a number of days and a template. The email goes out by itself, and a score shows who to call first.",
    visual: (
      <Visual>
        <Row>Contacted for 3 days <span className="ml-auto text-muted-foreground">Send email</span></Row>
        <Row>Hannah Pierce <span className="ml-auto inline-flex items-center gap-1 font-medium text-red-700"><Flame className="size-4" /> Hot</span></Row>
      </Visual>
    ),
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 px-5 py-20 sm:px-8 lg:py-28">
      <div className="mx-auto max-w-6xl">
        <h2 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">From the first signup to a customer, in one place</h2>
        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, text, visual }) => (
            <article key={title} className="overflow-hidden rounded-xl border bg-card shadow-sm sm:max-lg:grid sm:max-lg:grid-cols-2">
              {visual}
              <div className="self-center p-6">
                <h3 className="flex items-start gap-2.5 text-lg font-semibold tracking-tight">
                  <Icon aria-hidden="true" className="mt-1 size-5 shrink-0 text-primary" /> {title}
                </h3>
                <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
