import "./styles.css";
import "./components/upgrade-wizard";

const root = document.querySelector<HTMLDivElement>("#app");

if (!root) {
  throw new Error("未找到应用挂载点。");
}

const wizard = document.createElement("upgrade-wizard");
root.append(wizard);
