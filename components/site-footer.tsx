import { getAppVersionInfo } from "@/lib/app-version";

export function SiteFooter() {
  const { version, channel, channelLabel } = getAppVersionInfo();
  const isStable = channel === "stable";
  return (
    <footer className="border-t border-slate-200 px-4 py-4 text-xs text-slate-500">
      <div className="mx-auto flex w-full max-w-5xl flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <span>
          Recipe Organizer v{version}
        </span>
        <span className="inline-flex items-center gap-2 text-xs">
          {!isStable && (
            <span className="rounded-full text-rose-600">
              {channelLabel}
            </span>
          )}
          <span>© Devin Cunningham - {new Date().getFullYear()}</span>
        </span>
      </div>
    </footer>
  );
}
