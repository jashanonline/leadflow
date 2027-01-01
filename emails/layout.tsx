import type { ReactNode } from "react";

export const appUrl = () => process.env.NEXTAUTH_URL ?? "http://localhost:3000";
export const firstName = (name: string) => name.trim().split(/\s+/)[0];

const font = "Geist, -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/** Tables and inline styles, because many mail programs ignore everything else. */
type Props = { title?: string; preview: string; heading?: string; children: ReactNode; action?: string; href?: string; leave: string };

export function EmailLayout({ preview, heading, title = heading, children, action, href = appUrl(), leave }: Props) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="color-scheme" content="light" />
        <title>{title}</title>
      </head>
      <body style={{ margin: 0, padding: 0, backgroundColor: "#f8fafc", fontFamily: font, color: "#0f172a" }}>
        <div style={{ display: "none", maxHeight: 0, overflow: "hidden" }}>{preview}</div>
        <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ backgroundColor: "#f8fafc" }}>
          <tbody>
            <tr>
              <td align="center" style={{ padding: "32px 16px" }}>
                <table role="presentation" width="100%" cellPadding={0} cellSpacing={0} style={{ maxWidth: 560, textAlign: "left" }}>
                  <tbody>
                    <tr>
                      <td style={{ backgroundColor: "#4f46e5", borderRadius: "12px 12px 0 0", padding: "22px 32px", color: "#ffffff", fontSize: 20, fontWeight: 600 }}>LeadFlow</td>
                    </tr>
                    <tr>
                      <td style={{ backgroundColor: "#ffffff", border: "1px solid #e2e8f0", borderTop: 0, borderRadius: "0 0 12px 12px", padding: 32, fontSize: 16, lineHeight: "26px" }}>
                        {heading && <h1 style={{ margin: "0 0 16px", fontSize: 26, lineHeight: "32px", letterSpacing: "-0.02em" }}>{heading}</h1>}
                        {children}
                        {action && <p style={{ margin: "28px 0 0" }}>
                          <a href={href} style={{ display: "inline-block", backgroundColor: "#4f46e5", color: "#ffffff", textDecoration: "none", fontWeight: 600, padding: "12px 22px", borderRadius: 8 }}>{action}</a>
                        </p>}
                      </td>
                    </tr>
                    <tr>
                      <td style={{ padding: "20px 32px", color: "#64748b", fontSize: 13, lineHeight: "20px" }}>
                        You get this email because this address was used to sign up for LeadFlow. LeadFlow is a demo and uses made-up data only.
                        {leave && <><br /><a href={leave} style={{ color: "#64748b" }}>Unsubscribe</a></>}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  );
}

export const textFooter = (leave: string) => `You get this email because this address was used to sign up for LeadFlow.\nLeadFlow is a demo and uses made-up data only.${leave ? `\nUnsubscribe: ${leave}` : ""}`;
