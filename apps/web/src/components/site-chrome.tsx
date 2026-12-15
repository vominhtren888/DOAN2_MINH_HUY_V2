import { Suspense } from "react";
import { NutGoiNoi, Footer, Header, GoiDauTrang, Logo, ThanhTren } from "@/components/chrome";

export function KhungTrang({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={<div className="h-8 bg-navy" />}>
        <ThanhTren />
      </Suspense>
      <Header
        logo={
          <Suspense fallback={<span className="size-12 shrink-0" />}>
            <Logo />
          </Suspense>
        }
        call={
          <Suspense>
            <GoiDauTrang />
          </Suspense>
        }
      />
      <main className="flex-1">{children}</main>
      <Suspense>
        <Footer />
        <NutGoiNoi />
      </Suspense>
    </>
  );
}
