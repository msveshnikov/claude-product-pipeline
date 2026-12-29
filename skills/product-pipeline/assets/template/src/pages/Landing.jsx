import { Link } from 'react-router-dom';
import { t, useApp } from '../api.js';
import { track } from '../track.js';

export default function Landing() {
    const { config } = useApp();
    return (
        <>
            <section className="hero">
                <div>
                    <h1>{t('tagline')}</h1>
                    <p>{t('pitch')}</p>
                    <div className="row">
                        <Link className="button light" to="/signup">{t('start')}</Link>
                        {config.playUrl && (
                            <a className="button ghost" href={config.playUrl} onClick={() => track('download_app')}>{t('download')}</a>
                        )}
                    </div>
                </div>
                {/* A real screen of the app: ./gradlew :preview:shots, then bun store/graphics.mjs */}
                <img className="phone" src="/shot.png" alt="" width="1080" height="1920" />
            </section>
            <section className="features">
                {[['🗣️', 'feature1'], ['📸', 'feature2'], ['📱', 'feature3']].map(([emoji, key]) => (
                    <article className="card" key={key}>
                        <span className="emoji">{emoji}</span>
                        <h2>{t(key)}</h2>
                        <p>{t(`${key}Text`)}</p>
                    </article>
                ))}
            </section>
        </>
    );
}
