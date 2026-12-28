import { Footer } from "./Footer";
import { Header } from "./Header";
import type { Route } from "../types/ui";

export function Page({
  route,
  children,
  title,
  subtitle,
  action,
}: {
  route: Route;
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <>
      <Header route={route} />
      <main>
        {title && (
          <div className="page-heading">
            <div>
              <div className="eyebrow">FindIt UG</div>
              <h1>{title}</h1>
              {subtitle && <p>{subtitle}</p>}
            </div>
            {action}
          </div>
        )}
        {children}
      </main>
      <Footer />
    </>
  );
}
