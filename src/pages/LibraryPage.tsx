import { ArrowLeft, ArrowUpRight, BookOpen, FileStack, FolderKanban } from "lucide-react";
import { NavButton } from "../components/NavButton";

const collections = [
  {
    title: "发布叙事模板",
    count: "08 个条目",
    description: "从一句话定位到完整发布节奏的示例集合。",
    icon: <BookOpen size={21} />,
    tone: "orange",
  },
  {
    title: "研究归档",
    count: "14 个条目",
    description: "按季度整理的访谈、脉络与关键洞察。",
    icon: <FileStack size={21} />,
    tone: "blue",
  },
  {
    title: "产品原则",
    count: "06 个条目",
    description: "团队在复杂决策中反复使用的判断框架。",
    icon: <FolderKanban size={21} />,
    tone: "green",
  },
];

export function LibraryPage() {
  return (
    <div className="page library-page">
      <header className="page-topline">
        <p className="eyebrow">
          <span className="eyebrow-dot" />
          LUMEN / 资料库
        </p>
        <NavButton
          to="/insights"
          fromLabel="资料库"
          reason="从资料库返回洞察"
          className="text-nav-button"
        >
          <ArrowLeft size={15} />
          返回洞察
        </NavButton>
      </header>

      <div className="library-heading">
        <h1 id="library-title" tabIndex={-1}>
          资料库<span>.</span>
        </h1>
        <p>把团队反复使用的判断，沉淀成可以继续生长的材料。</p>
      </div>

      <div className="library-grid">
        {collections.map((collection, index) => (
          <article className={`library-card ${collection.tone}`} key={collection.title}>
            <div className="library-card-top">
              <div className="library-icon">{collection.icon}</div>
              <span>{String(index + 1).padStart(2, "0")}</span>
            </div>
            <div>
              <p className="mini-label">{collection.count}</p>
              <h2>{collection.title}</h2>
              <p>{collection.description}</p>
            </div>
            <button type="button" className="library-open" aria-label={`打开${collection.title}`}>
              <ArrowUpRight size={17} />
            </button>
          </article>
        ))}
      </div>

      <div className="library-footer">
        <div>
          <p className="mini-label">最近更新</p>
          <h3>设计系统 v2.4</h3>
          <p>新增导航反馈与空状态组件，适用于复杂后台产品。</p>
        </div>
        <div className="library-date">
          <strong>03</strong>
          <span>DEC / 2026</span>
        </div>
      </div>
    </div>
  );
}
