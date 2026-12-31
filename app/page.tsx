import Link from "next/link";
import { SignupForm } from "@/components/forms/signup-form";
import { DashboardPreview } from "@/components/landing/dashboard-preview";
import { Features } from "@/components/landing/features";
import { MobileMenu } from "@/components/landing/mobile-menu";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

const steps = [
  ["Someone signs up", "They leave their name, email address and phone number on your page."],
  ["LeadFlow says hello", "The lead is saved as New, and the welcome email goes out by itself."],
  ["Your team closes the loop", "Call the lead and update the status. If nobody does, the reminder goes out the next day."],
];

export default function LandingPage() {
  return (
    <>
      <a href="#signup" className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:m-3 focus:bg-card focus:px-4 focus:py-2">
        Skip to the signup form
      </a>
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-2 px-5 sm:gap-7 sm:px-8">
          <Link href="/" aria-label="LeadFlow home" className="mr-auto">
            <Logo className="max-[400px]:text-base" />
          </Link>
          <nav aria-label="Main" className="flex items-center gap-7 text-sm font-medium">
            <a href="#features" className="hidden hover:text-primary md:block">Features</a>
            <a href="#how-it-works" className="hidden hover:text-primary md:block">How it works</a>
            <Link href="/login" className="hover:text-primary max-sm:px-2">Team Login</Link>
          </nav>
          <Button asChild className="max-sm:hidden">
            <a href="#signup">Get Early Access</a>
          </Button>
          <MobileMenu />
        </div>
      </header>

      <main>
        <section className="relative overflow-hidden lg:grid lg:min-h-[calc(100dvh-4rem)] lg:grid-cols-2">
          <div className="flex items-center px-5 py-14 sm:px-8 lg:justify-end lg:py-16 lg:pr-16">
            <div className="w-full max-w-[34rem]">
              <h1 className="text-4xl leading-[1.05] font-semibold tracking-[-0.035em] sm:text-5xl xl:text-6xl">Never lose a lead because nobody followed up</h1>
              <p className="mt-5 text-lg leading-relaxed text-muted-foreground">
                Capture leads. Track progress. Automate follow-ups. LeadFlow keeps every signup in one list and writes to the ones your team has not called yet.
              </p>
              <div id="signup" className="mt-8 scroll-mt-24 rounded-xl border bg-card p-6 shadow-sm">
                <SignupForm />
              </div>
            </div>
          </div>
          <div className="flex items-center bg-primary px-5 py-14 sm:px-8 lg:px-14">
            <div className="mx-auto w-full max-w-xl lg:mx-0">
              <DashboardPreview />
            </div>
          </div>
        </section>

        <Features />

        <section id="how-it-works" className="scroll-mt-16 border-y bg-card px-5 py-20 sm:px-8 lg:py-28">
          <div className="mx-auto max-w-6xl">
            <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">How it works</h2>
            <ol className="mt-12 grid gap-10 md:grid-cols-3 md:gap-8">
              {steps.map(([title, text], i) => (
                <li key={title} className="border-t-2 border-primary pt-5">
                  <span aria-hidden="true" className="text-4xl font-semibold tracking-tight text-primary">{i + 1}</span>
                  <h3 className="mt-3 text-lg font-semibold tracking-tight">{title}</h3>
                  <p className="mt-2 leading-relaxed text-muted-foreground">{text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="bg-slate-900 px-5 py-20 text-white sm:px-8">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-8">
            <h2 className="max-w-xl text-3xl font-semibold tracking-tight sm:text-4xl">Try it with a made-up lead and watch the email arrive</h2>
            <Button asChild size="lg" className="bg-white text-slate-900 hover:bg-indigo-100">
              <a href="#signup">Get Early Access</a>
            </Button>
          </div>
        </section>
      </main>

      <footer className="px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-10 gap-y-5 text-sm text-muted-foreground">
          <Logo className="text-foreground" />
          <p>LeadFlow is a demo. The people and numbers shown are made up.</p>
          <nav aria-label="Footer" className="flex gap-6">
            <a href="#features" className="hover:text-foreground">Features</a>
            <a href="#how-it-works" className="hover:text-foreground">How it works</a>
            <Link href="/login" className="hover:text-foreground">Team Login</Link>
          </nav>
        </div>
      </footer>
    </>
  );
}
