"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

const links = [
  ["#features", "Features"],
  ["#how-it-works", "How it works"],
  ["#signup", "Get Early Access"],
];

export function MobileMenu() {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Open menu" className="-mr-2 md:hidden">
          <Menu className="size-5" />
        </Button>
      </SheetTrigger>
      <SheetContent className="gap-0 p-6 pt-16">
        <SheetTitle className="sr-only">Menu</SheetTitle>
        <SheetDescription className="sr-only">Sections of this page</SheetDescription>
        <nav aria-label="Mobile" className="grid text-lg font-medium">
          {links.map(([href, label]) => (
            <SheetClose key={href} asChild>
              <a href={href} className="border-b py-3.5">{label}</a>
            </SheetClose>
          ))}
          <Link href="/login" className="py-3.5">Team Login</Link>
        </nav>
      </SheetContent>
    </Sheet>
  );
}
