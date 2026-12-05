import React from 'react'
import { Action, Panel, Shell } from './CoastalShell'

export default function HomeFrame({ children, t, development = false, onDestination,
    privacyHref = '/privacy/index.html', termsHref = '/terms/index.html', ...shellProps }) {
    return <Shell {...shellProps} t={t} heroBrand><main className="sk-next-home">
        <section className="sk-next-hero">
            <div className="sk-next-hero-copy"><p className="sk-next-eyebrow">{t("eyebrow")}</p>
                <h1>{t("headlineStart")}<br/><em>{t("headlineEnd")}</em></h1>
                <p className="sk-next-lead">{t("lead")}</p>
                {children}
                {development && <Action tone="quiet" onClick={() => onDestination('local')}>{t('local')}</Action>}
            </div>
        </section>
        {development && <section className="sk-next-home-tools" aria-label={t("devTools")}>
            {[
                ['customize', 'createSurfer', 'surferCopy'],
                ['obstacles', 'exploreOcean', 'obstacleCopy'],
                ['studio', 'behind', 'studioCopy'],
            ].map(([target, title, copy]) => <Panel key={target}><p className="sk-next-eyebrow">{t(target)}</p><h2>{t(title)}</h2><p>{t(copy)}</p><Action tone="quiet" aria-label={t("explore", { target: t(target) })} onClick={() => onDestination(target)}>{t("exploreLabel")} <span aria-hidden="true">→</span></Action></Panel>)}
        </section>}
        <footer className="sk-next-footer">
            <nav aria-label={t("legal")} className="sk-next-legal">
                <a href={privacyHref} target="_blank" rel="noopener noreferrer">{t("privacy")}</a>
                <span aria-hidden="true">·</span>
                <a href={termsHref} target="_blank" rel="noopener noreferrer">{t("terms")}</a>
            </nav>
        </footer>
    </main></Shell>
}
