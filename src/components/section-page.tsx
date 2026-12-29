import Link from "next/link";
import { WorkspaceShell } from "@/components/workspace-shell";

type SectionPageProps = {
  active: string;
  eyebrow: string;
  title: string;
  accent: string;
  description: string;
  icon: string;
  emptyTitle: string;
  emptyBody: string;
  action?: { label: string; href: string };
};

export function SectionPage(props: SectionPageProps) {
  return <WorkspaceShell active={props.active}>
    <div className="content section-content">
      <div className="section-page-heading"><div><div className="eyebrow"><span className="spark">✳</span>{props.eyebrow}</div><h1>{props.title} <span>{props.accent}</span></h1><p className="welcome-sub">{props.description}</p></div><div className="section-year">2027 <span>⌄</span></div></div>
      <div className="section-toolbar"><div className="section-tabs"><span className="selected-tab">Overview</span><span>Archive</span></div><div className="section-toolbar-right"><span className="section-filter">All categories <b>⌄</b></span>{props.action && <Link className="setup-button section-action" href={props.action.href}>＋ {props.action.label}</Link>}</div></div>
      <section className="section-empty surface"><div className="section-empty-icon">{props.icon}</div><h2>{props.emptyTitle}</h2><p>{props.emptyBody}</p>{props.action && <Link className="empty-action" href={props.action.href}>{props.action.label} <span>↗</span></Link>}<span className="empty-note">Your workspace is private. Only information you add will appear here.</span></section>
    </div>
  </WorkspaceShell>;
}
