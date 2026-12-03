export interface RouteMeta {
  path: string;
  label: string;
  shortLabel: string;
}

export const routes: RouteMeta[] = [
  { path: "/", label: "总览", shortLabel: "总览" },
  { path: "/workspace", label: "工作区", shortLabel: "工作区" },
  { path: "/insights", label: "洞察", shortLabel: "洞察" },
  { path: "/library", label: "资料库", shortLabel: "资料库" },
];

export const routeMeta = (path: string): RouteMeta =>
  routes.find((route) => route.path === path) ?? {
    path,
    label: path === "/" ? "总览" : path.replace("/", ""),
    shortLabel: path.replace("/", "") || "总览",
  };
