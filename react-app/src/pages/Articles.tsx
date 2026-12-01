import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { firstValueFrom } from 'rxjs';
import type { Article } from '../../../src/app/interfaces/article';
import { Action } from '../components/ui';
import { useServices } from '../core/context';
import { articleDate } from '../core/date';
// Retained component, intentionally not added to the existing navigation or routes.
export function Articles() {
  const { api, dialog } = useServices();
  const navigate = useNavigate();
  const [articles, setArticles] = useState<Article[]>([]);
  useEffect(() => {
    const subscription = api.getArticles().subscribe({ next: setArticles, error: () => {} });
    return () => subscription.unsubscribe();
  }, [api]);
  async function remove(article: Article) {
    if (!confirm(`Radera krönikan "${article.title}"?`)) return;
    try {
      await firstValueFrom(api.deleteArticle(article.id));
      setArticles(articles.filter((a) => a.id !== article.id));
    } catch (error) {
      console.error('Failed to delete article', error);
    }
  }
  return (
    <section>
      <header>
        <h2>Krönikor 25/26</h2>
        <Action
          onClick={() => {
            const ref = dialog.open('add-article');
            ref.afterClosed().subscribe((result) => {
              if (result?.created) {
                void firstValueFrom(api.getArticles()).then(setArticles);
                if (result.id) navigate('/kronikor/' + result.id);
              }
            });
          }}
        >
          Ny krönika
        </Action>
      </header>
      {articles.length ? (
        articles.map((article) => (
          <article key={article.id} onClick={() => navigate('/kronikor/' + article.id)}>
            <Link to={'/kronikor/' + article.id}>
              <h3>{article.title}</h3>
            </Link>
            <time>{articleDate(article.created_at)}</time>
            <p>
              {article.content.slice(0, 160)}
              {article.content.length > 160 ? '…' : ''}
            </p>
            <Action
              aria-label="Radera krönika"
              onClick={(event) => {
                event.stopPropagation();
                void remove(article);
              }}
            >
              ×
            </Action>
          </article>
        ))
      ) : (
        <p>Inga krönikor än.</p>
      )}
    </section>
  );
}
export function ArticleDetail() {
  const { id } = useParams(),
    { api } = useServices();
  const [article, setArticle] = useState<Article>(),
    [loading, setLoading] = useState(true),
    [error, setError] = useState('');
  useEffect(() => {
    if (!id || !Number(id)) {
      setError('Ogiltigt artikel-id.');
      setLoading(false);
      return;
    }
    const subscription = api.getArticleById(Number(id)).subscribe({
      next: (article) => {
        setArticle(article);
        setLoading(false);
      },
      error: () => {
        setError('Kunde inte ladda artikeln.');
        setLoading(false);
      },
    });
    return () => subscription.unsubscribe();
  }, [id, api]);
  return (
    <main className="article-container">
      <section className="article-detail-card">
        {loading ? (
          <p>Laddar krönika…</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <>
            <header>
              <h2>{article?.title}</h2>
              <time>{article && articleDate(article.created_at, true)}</time>
            </header>
            <div className="article-body">{article?.content}</div>
          </>
        )}
        {!loading && <Link to="/kronikor">{error ? 'Tillbaka' : 'Tillbaka till krönikor'}</Link>}
      </section>
    </main>
  );
}
