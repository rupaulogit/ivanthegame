import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { AuthProvider } from "@/lib/auth/provider";
import { PreviewHostBridge } from "@/components/preview-host-bridge";
import { t } from "@/locales/i18n";
import appCss from "../styles.css?url";

export const Route = createRootRoute({
  head: () => {
    const base = import.meta.env.BASE_URL || "/";
    const href = (path: string) => `${base}${path.replace(/^\//, "")}`;
    return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: t("app.title") },
      { name: "theme-color", content: "#1E1A2E" },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: href("favicon.svg") },
      { rel: "stylesheet", href: appCss },
      { rel: "manifest", href: href("__grok/manifest.webmanifest") },
      { rel: "apple-touch-icon", href: href("__grok/icon-180.png") },
    ],
    };
  },
  component: () => (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        <PreviewHostBridge />
        <AuthProvider>
          <Outlet />
        </AuthProvider>
        <Scripts />
      </body>
    </html>
  ),
});
