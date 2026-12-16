"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { AnimatedValue } from "@/components/shared/animated-number";
import { adminMotion } from "@/lib/motion";

type ChartVisit = { revision: string; intent: number };
function createScope(pathname: string) {
  return { pathname, visits: new Map<string, ChartVisit>(), firstViews: new Set<string>(), intent: 0 };
}
const ChartScope = createContext<ReturnType<typeof createScope> | null>(null);

export function useAdminFirstView(name: string) {
  const views = useContext(ChartScope)?.firstViews;
  const [first] = useState(() => !views?.has(name));
  useLayoutEffect(() => { views?.add(name); }, [views, name]);
  return first;
}

export function AdminKpiNumber({ label, amount, format }: {
  label: string; amount: number; format?: Parameters<typeof AnimatedValue>[0]["format"];
}) {
  const first = useAdminFirstView(`kpi-${label}`);
  return <AnimatedValue amount={amount} format={format ?? "plain"} fromZero={first} milliseconds={adminMotion.chart} />;
}

export function AdminChartScope({ pathname, children }: { pathname: string; children: ReactNode }) {
  const [scope, setScope] = useState(() => createScope(pathname));
  if (scope.pathname !== pathname) setScope(createScope(pathname));
  const markFilter = (target: EventTarget) => {
    if (target instanceof Element && target.closest("[data-admin-chart-filter]")) {
      setScope((current) => ({ ...current, intent: current.intent + 1 }));
    }
  };
  return <ChartScope.Provider value={scope}>
    <div className="contents"
      onClickCapture={(event) => {
        if (event.target instanceof Element && event.target.closest("a") && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
          markFilter(event.target);
        }
      }}
      onSubmitCapture={(event) => markFilter(event.target)}>{children}</div>
  </ChartScope.Provider>;
}

export function AdminChartMotion({ name, revision = "", visible = true, children }: {
  name: string; revision?: string; visible?: boolean; children: ReactNode;
}) {
  const scope = useContext(ChartScope);
  function getEntrance() {
    const previous = scope?.visits.get(name);
    if (!previous) return visible ? "initial" : undefined;
    return previous.revision !== revision && previous.intent !== scope?.intent ? "filter" : undefined;
  }
  const [presentation, setPresentation] = useState(() => ({ revision, entrance: getEntrance(), alternate: false }));
  if (presentation.revision !== revision) {
    setPresentation({ revision, entrance: getEntrance(), alternate: !presentation.alternate });
  }
  const visits = scope?.visits;
  const intent = scope?.intent ?? 0;
  useLayoutEffect(() => {
    if (visits?.get(name)?.revision !== revision) visits?.set(name, { revision, intent });
  }, [visits, name, revision, intent]);

  return visible ? <div className="contents" data-admin-chart={presentation.entrance} data-alternate={presentation.alternate || undefined}
    onAnimationEnd={(event) => {
      if (event.animationName.startsWith("admin-chart-")) {
        setPresentation((current) => ({ ...current, entrance: undefined }));
      }
    }}>{children}</div> : null;
}
