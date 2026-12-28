import { useState, type FormEvent, type ReactNode } from "react";
import type { state } from "../../server/domain";
import { stageThemeLabels, type StageTheme, type StageView } from "../../shared/stage";
import { api, upload } from "./api";
import { Icon } from "./components";
import RoundSettings from "./RoundSettings";
import { SelfSettings } from "./SelfService";
import { CheckinSettings } from "./CheckinPage";
import "./activity-settings.css";

const categories = [
  { id: "basics", title: "基本信息", icon: "edit" },
  { id: "rounds", title: "抽奖轮次", icon: "list" },
  { id: "stage", title: "舞台与展示", icon: "screen" },
  { id: "checkin", title: "扫码报名", icon: "people" },
  { id: "self", title: "自主抽奖", icon: "play" },
  { id: "management", title: "活动管理", icon: "settings" },
] as const;
export type SettingsSection = (typeof categories)[number]["id"];
type Activity = Awaited<ReturnType<typeof state>>;

export default function ActivitySettings({ activity, section, setSection, refresh, openHost, management }: {
  activity: Activity;
  section: SettingsSection;
  setSection: (section: SettingsSection) => void;
  refresh: () => Promise<void>;
  openHost: () => void;
  management: ReactNode;
}) {
  return <div className="activity-settings-layout">
    <nav className="settings-nav panel" aria-label="活动设置分类">
      {categories.map(item => <button type="button" key={item.id} aria-current={section === item.id ? "page" : undefined}
        onClick={() => setSection(item.id)}><Icon name={item.icon} size={17} />{item.title}</button>)}
    </nav>
    <div className="settings-body">
      {section === "basics" && <SettingsForm key="basics" activity={activity} refresh={refresh} />}
      {section === "rounds" && <RoundSettings activity={activity} refresh={refresh} openHost={openHost} />}
      {section === "stage" && <SettingsForm key="stage" activity={activity} refresh={refresh} stage />}
      {section === "checkin" && <CheckinSettings key={activity.id} activity={activity} refresh={refresh} />}
      {section === "self" && <SelfSettings key={activity.id} activity={activity} refresh={refresh} />}
      {section === "management" && <section className="panel settings-content">
        <header className="settings-heading"><div><h2>活动管理</h2><p>复制、归档或删除活动，查看操作记录。</p></div></header>
        {management}
      </section>}
    </div>
  </div>;
}

function SettingsForm({ activity, refresh, stage = false }: {
  activity: Activity;
  refresh: () => Promise<void>;
  stage?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [removeMusic, setRemoveMusic] = useState(false);
  const [removeHero, setRemoveHero] = useState(false);
  const [removeBackground, setRemoveBackground] = useState(false);
  const [savedRevision, setSavedRevision] = useState(0);
  const path = "/activities/" + activity.id;
  const config = activity.stageConfig;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || activity.archived) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (!stage) {
        await api(path, "PATCH", { name: form.get("name"), subtitle: form.get("subtitle") });
      } else {
        const hero = form.get("heroImage") as File;
        const background = form.get("background") as File;
        const brand = form.get("brandImage") as File;
        const music = form.get("music") as File;
        const images = await Promise.all([
          hero?.size ? upload(hero) : undefined,
          background?.size ? upload(background) : undefined,
          brand?.size ? upload(brand) : undefined,
        ]);
        const heroUrl = images[0] ?? (removeHero ? "" : undefined);
        const bgUrl = images[1] ?? (removeBackground ? "" : undefined);
        const musicUrl = music.size ? (await api<{ url: string }>("/audio", "POST", music)).url : removeMusic ? "" : undefined;
        const view = await api<StageView>(path + "/host-stage");
        await api(path + "/stage-command", "POST", {
          requestId: crypto.randomUUID(), expectedVersion: view.session.version, action: "config",
          config: {
            theme: (form.get("theme") as StageTheme) || "arcade",
            brandText: String(form.get("brandText") ?? ""),
            welcomeText: form.get("welcome"),
            endText: form.get("end"),
            countdown: form.has("countdown"),
            celebrate: form.has("celebrate"),
            maskNames: form.has("maskNames"),
            showDepartment: form.has("showDepartment"),
            showStageTitle: form.has("showStageTitle"),
            volume: Number(form.get("volume")),
            ...(musicUrl !== undefined ? { music: musicUrl } : {}),
          },
          display: {
            color: form.get("color"),
            showCompany: form.has("showCompany"),
            showStore: form.has("showStore"),
            ...(heroUrl !== undefined ? { heroImage: heroUrl } : {}),
            ...(bgUrl !== undefined ? { background: bgUrl } : {}),
            ...(images[2] ? { brandImage: images[2] } : {}),
          },
        });
        setRemoveMusic(false);
        setRemoveHero(false);
        setRemoveBackground(false);
      }
      await refresh();
      setSavedRevision(value => value + 1);
      setNotice(stage ? "舞台与展示设置已保存" : "基本信息已保存");
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <section className="panel settings-content">
    <header className="settings-heading"><div>
      <h2>{stage ? "舞台与展示" : "基本信息"}</h2>
      <p>{stage ? "设置投影画面、欢迎语、揭晓效果和音乐。" : "设置活动名称和用于现场展示的副标题。"}</p>
    </div></header>
    {error && <p role="alert" className="error">{error}</p>}
    {notice && <p role="status" className="host-notice">{notice}</p>}
    <form className="settings-form" onSubmit={submit} key={savedRevision}>
      <fieldset disabled={activity.archived || busy}>
        {stage ? <>
          <div className="settings-group">
            <h3>主题风格与画面</h3>
            <div className="form-grid">
              <label>视觉主题
                <select name="theme" defaultValue={config.theme ?? "arcade"}>
                  {(Object.keys(stageThemeLabels) as StageTheme[]).map(key => (
                    <option key={key} value={key}>{stageThemeLabels[key].name}</option>
                  ))}
                </select>
                <small>电玩动漫主题专为年会大屏设计，高对比霓虹视觉；也可切回经典双11主题。</small>
              </label>
              <label>大屏品牌标语
                <input name="brandText" maxLength={80} defaultValue={config.brandText ?? ""} placeholder="留空使用主题默认标语（如：2026 年度盛典）" />
              </label>
              <label>① 开场主视觉 KV（大屏主页纯净全屏 & 后台概览主图）
                <input type="file" name="heroImage" accept="image/png,image/jpeg,image/webp" />
                <small>推荐 16:9 完整主视觉海报；欢迎页将 100% 无遮挡纯净展示。</small>
                {activity.heroImage && (
                  <>
                    <img className="upload-preview" src={activity.heroImage} alt="当前开场主视觉" />
                    <label className="settings-switch">
                      <b>移除已上传开场主视觉（恢复主题默认）</b>
                      <input type="checkbox" checked={removeHero} onChange={e => setRemoveHero(e.target.checked)} />
                    </label>
                  </>
                )}
              </label>
              <label>② 抽奖舞台底图（抽奖 / 礼品墙 / 中奖墙背景）
                <input type="file" name="background" accept="image/png,image/jpeg,image/webp" />
                <small>推荐中间留空的深色舞台图；留空时将自动柔焦压暗主视觉或使用主题舞台底图。</small>
                {activity.background && (
                  <>
                    <img className="upload-preview" src={activity.background} alt="当前舞台底图" />
                    <label className="settings-switch">
                      <b>移除已上传舞台底图</b>
                      <input type="checkbox" checked={removeBackground} onChange={e => setRemoveBackground(e.target.checked)} />
                    </label>
                  </>
                )}
              </label>
              <label>品牌 Logo 图片<input type="file" name="brandImage" accept="image/png,image/jpeg,image/webp" />
                {activity.brandImage && <img className="upload-preview" src={activity.brandImage} alt="当前品牌图片" />}</label>
              <label>活动主色<input type="color" name="color" defaultValue={activity.color} /></label>
            </div>
            <label className="settings-switch"><b>功能页顶部显示活动大标题（底图自带标题时可关闭）</b><input type="checkbox" name="showStageTitle" defaultChecked={config.showStageTitle ?? true} /></label>
            <label className="settings-switch"><b>大屏对姓名打码（年会建议关闭以展示全名）</b><input type="checkbox" name="maskNames" defaultChecked={config.maskNames ?? true} /></label>
            <label className="settings-switch"><b>大屏展示部门名称</b><input type="checkbox" name="showDepartment" defaultChecked={config.showDepartment ?? true} /></label>
            <label className="settings-switch"><b>大屏展示公司名称</b><input type="checkbox" name="showCompany" defaultChecked={activity.showCompany} /></label>
            <label className="settings-switch"><b>大屏展示门店名称</b><input type="checkbox" name="showStore" defaultChecked={activity.showStore} /></label>
          </div>
          <div className="settings-group">
            <h3>现场文案与揭晓</h3>
            <div className="form-grid">
              <label>欢迎语<input name="welcome" maxLength={120} defaultValue={config.welcomeText} /></label>
              <label>结束语<input name="end" maxLength={120} defaultValue={config.endText} /></label>
            </div>
            <label className="settings-switch"><b>开启 3-2-1 倒计时</b><input type="checkbox" name="countdown" defaultChecked={config.countdown} /></label>
            <label className="settings-switch"><b>揭晓彩带</b><input type="checkbox" name="celebrate" defaultChecked={config.celebrate} /></label>
          </div>
          <div className="settings-group">
            <h3>音乐</h3>
            <label>音量<input type="range" name="volume" min={0} max={1} step={0.1} defaultValue={config.volume} /></label>
            <label>上传活动音乐<input type="file" name="music" accept="audio/mpeg,audio/wav,audio/ogg" /></label>
            {config.music && <label className="settings-switch"><b>移除已上传音乐</b><input type="checkbox" checked={removeMusic} onChange={e => setRemoveMusic(e.target.checked)} /></label>}
          </div>
        </> : <div className="form-grid">
          <label>活动名称<input name="name" defaultValue={activity.name} maxLength={80} required /></label>
          <label>活动副标题<input name="subtitle" defaultValue={activity.subtitle} maxLength={120} /></label>
        </div>}
        <footer className="settings-footer"><button type="submit" className="button primary">{busy ? "保存中…" : "保存设置"}</button></footer>
      </fieldset>
    </form>
  </section>;
}
