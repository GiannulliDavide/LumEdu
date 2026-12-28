import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { generaMateriaId, useDidattica } from '../../context/DidatticaContext';
import { ottieniNomeIstituto } from '../../services/istitutiService';
import type { MaterialeDidattico, QuizDidattico } from '../../types/models';

export interface DocenteArchivioPubblicoViewProps {
  modalita: 'archivio_pubblico' | 'i_miei_post';
  materiaIniziale?: string;
  onApriMieiPost?: () => void;
  onApriArchivioPubblico?: () => void;
}

type FiltroTipoPost = 'tutti' | 'quiz' | 'materiali';

interface PostArchivioItem {
  chiave: string;
  id: string;
  tipo: 'quiz' | 'materiale';
  titolo: string;
  materia: string;
  materiaId: string;
  docenteId: string;
  docenteNome: string;
  istitutoId?: string;
  nomeIstituto: string;
  descrizione: string;
  dettaglioSecondario: string;
  likes: number;
  piaciuto: boolean;
  isAltraScuola: boolean;
  pubblico: boolean;
  etichettaVisibilita: string;
  rawMateriale?: MaterialeDidattico;
  rawQuiz?: QuizDidattico;
}

function normalizzaRicerca(valore: string): string {
  return valore
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ');
}

export function DocenteArchivioPubblicoView({
  modalita,
  materiaIniziale,
  onApriMieiPost,
  onApriArchivioPubblico,
}: DocenteArchivioPubblicoViewProps) {
  const { utente, istitutoAttivo } = useAuth();
  const {
    materiali,
    quizDidattici,
    attivaLikeMateriale,
    attivaLikeQuiz,
    salvaMaterialeArchivioInBozza,
    salvaQuizArchivioInBozza,
  } = useDidattica();

  const docenteId = utente?.id ?? 'doc-1';
  const docenteNome = utente?.nome ?? 'Docente';
  const istitutoCorrenteId = istitutoAttivo?.id ?? 'ist-salvemini';

  const [filtroTipo, setFiltroTipo] = useState<FiltroTipoPost>('tutti');
  const [filtroMateria, setFiltroMateria] = useState<string>('tutte');
  const [ricerca, setRicerca] = useState('');
  const [feedbackBozza, setFeedbackBozza] = useState('');

  // Costruisce elenco unificato di Materiali e Quiz
  const tuttiMaterialiItem: PostArchivioItem[] = materiali
    .filter((m) => !m.isBozza && m.origine !== 'archivio_pubblico')
    .map((mat) => {
      const piaciuto =
        Boolean(mat.piaciutoDaMe) ||
        (mat.piaciutiDaUtenti?.includes(docenteId) ?? false);
      return {
        chiave: `mat-${mat.id}`,
        id: mat.id,
        tipo: 'materiale',
        titolo: mat.titolo,
        materia: mat.materia,
        materiaId: mat.materiaId ?? generaMateriaId(mat.materia),
        docenteId: mat.autoreId,
        docenteNome: mat.autoreNome,
        istitutoId: mat.istitutoId,
        nomeIstituto: ottieniNomeIstituto(mat.istitutoId),
        descrizione:
          mat.contenuto.length > 155
            ? `${mat.contenuto.slice(0, 152)}...`
            : mat.contenuto,
        dettaglioSecondario:
          mat.paroleChiave.length > 0
            ? `Parole chiave: ${mat.paroleChiave.slice(0, 3).join(', ')}`
            : 'Scheda didattica inclusiva',
        likes: mat.likes ?? 0,
        piaciuto,
        isAltraScuola: Boolean(mat.istitutoId && mat.istitutoId !== istitutoCorrenteId),
        pubblico: Boolean(mat.pubblico),
        etichettaVisibilita: mat.pubblico
          ? 'Archivio Pubblico'
          : mat.visibilita === 'singola_classe' && mat.destinatarioSpecifica
            ? `Classe ${mat.destinatarioSpecifica}`
            : mat.visibilita === 'piu_classi' && mat.classiDestinatarie?.length
              ? `Classi ${mat.classiDestinatarie.join(', ')}`
              : 'Pubblicato in classe',
        rawMateriale: mat,
      };
    });

  const tuttiQuizItem: PostArchivioItem[] = quizDidattici
    .filter((q) => !q.isBozza && q.pubblicato !== false && q.origine !== 'archivio_pubblico')
    .map((quiz) => {
      const likes = quiz.likes ?? 0;
      const piaciuto =
        Boolean(quiz.piaciutoDaMe) ||
        (quiz.piaciutiDaUtenti?.includes(docenteId) ?? false);
      return {
        chiave: `qz-${quiz.id}`,
        id: quiz.id,
        tipo: 'quiz',
        titolo: quiz.titolo,
        materia: quiz.materia,
        materiaId: quiz.materiaId ?? generaMateriaId(quiz.materia),
        docenteId: quiz.docenteId ?? '',
        docenteNome: quiz.docenteNome ?? 'Docente piattaforma',
        istitutoId: quiz.istitutoId,
        nomeIstituto: ottieniNomeIstituto(quiz.istitutoId),
        descrizione: `Argomento: ${quiz.argomento ?? quiz.titolo} · ${quiz.domande.length} ${
          quiz.domande.length === 1 ? 'domanda' : 'domande'
        }${quiz.isCompitoInClasse ? ' · Compito in classe' : ''}`,
        dettaglioSecondario: `Soglia allerta errori: N = ${quiz.sogliaErroriAllerta ?? 3}`,
        likes,
        piaciuto,
        isAltraScuola: Boolean(quiz.istitutoId && quiz.istitutoId !== istitutoCorrenteId),
        pubblico: Boolean(quiz.pubblico),
        etichettaVisibilita: quiz.pubblico
          ? 'Archivio Pubblico'
          : quiz.classeId
            ? `Classe ${quiz.classeId}`
            : 'Pubblicato in classe',
        rawQuiz: quiz,
      };
    });

  const elencoBase = [...tuttiMaterialiItem, ...tuttiQuizItem].filter((item) => {
    if (modalita === 'archivio_pubblico') {
      // Tutti i post pubblici di altri docenti (anche appartenenti ad altre scuole)
      return item.pubblico && item.docenteId !== docenteId;
    }
    // I miei post: tutto ciò che il docente ha pubblicato (sia in Archivio Pubblico sia nelle classi)
    return item.docenteId === docenteId;
  });

  const materieDisponibili = Array.from(
    new Set(elencoBase.map((p) => p.materia))
  ).sort((a, b) => a.localeCompare(b, 'it'));

  const queryNorm = normalizzaRicerca(ricerca);

  const postFiltrati = elencoBase.filter((item) => {
    if (filtroTipo === 'quiz' && item.tipo !== 'quiz') return false;
    if (filtroTipo === 'materiali' && item.tipo !== 'materiale') return false;
    if (
      filtroMateria !== 'tutte' &&
      item.materiaId !== generaMateriaId(filtroMateria)
    ) {
      return false;
    }
    if (!queryNorm) return true;
    const testo = normalizzaRicerca(
      `${item.titolo} ${item.materia} ${item.docenteNome} ${item.nomeIstituto} ${item.descrizione}`
    );
    return testo.includes(queryNorm);
  });

  const totaleLikeRicevuti = elencoBase.reduce((acc, p) => acc + p.likes, 0);
  const totaleQuizPubblicati = elencoBase.filter((p) => p.tipo === 'quiz').length;
  const totaleMaterialiPubblicati = elencoBase.filter(
    (p) => p.tipo === 'materiale'
  ).length;

  const toggleLikePost = (item: PostArchivioItem) => {
    if (item.tipo === 'materiale') {
      attivaLikeMateriale(item.id, docenteId);
    } else {
      attivaLikeQuiz(item.id, docenteId);
    }
  };

  const salvaInBozza = (item: PostArchivioItem) => {
    if (item.tipo === 'materiale') {
      const copia = salvaMaterialeArchivioInBozza({
        materialeId: item.id,
        docenteId,
        docenteNome,
        istitutoId: istitutoCorrenteId,
      });
      if (copia) {
        setFeedbackBozza(
          `Materiale "${item.titolo}" salvato in Archivio privato → Salvati dall'Archivio Pubblico.`
        );
      }
    } else {
      const copia = salvaQuizArchivioInBozza({
        quizId: item.id,
        docenteId,
        docenteNome,
        istitutoId: istitutoCorrenteId,
      });
      if (copia) {
        setFeedbackBozza(
          `Quiz "${item.titolo}" salvato in Archivio privato → Salvati dall'Archivio Pubblico.`
        );
      }
    }
  };

  return (
    <div className="page-section">
      <section
        className="card"
        style={{
          display: 'grid',
          gap: '16px',
          backgroundImage:
            'radial-gradient(circle at top right, var(--accent-primary-soft), transparent 60%)',
        }}
      >
        <div className="page-header" style={{ alignItems: 'flex-start' }}>
          <div style={{ display: 'grid', gap: '6px', maxWidth: '680px' }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
              <span className="subject-tag">
                {modalita === 'archivio_pubblico'
                  ? 'Archivio Pubblico · Docenti Piattaforma'
                  : 'I miei post pubblicati'}
              </span>
              {materiaIniziale && (
                <span className="inline-pill-muted">Contesto: {materiaIniziale}</span>
              )}
            </div>
            <h1 className="page-title">
              {modalita === 'archivio_pubblico'
                ? 'Archivio Pubblico — Post di altri docenti'
                : 'I miei post — Quiz e Materiali pubblicati'}
            </h1>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.95rem' }}>
              {modalita === 'archivio_pubblico'
                ? 'Esplora quiz e materiali didattici condivisi da docenti di tutta la piattaforma, anche di altre scuole. Puoi filtrare per tipologia e materia, mettere Like o salvarli in bozza.'
                : 'Consulta tutto ciò che hai pubblicato (sia quiz sia materiali), filtra per materia e verifica quanti Like hai ricevuto dagli altri utenti.'}
            </p>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            {modalita === 'archivio_pubblico' && onApriMieiPost && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={onApriMieiPost}
              >
                Vai a I miei post
              </button>
            )}
            {modalita === 'i_miei_post' && onApriArchivioPubblico && (
              <button
                type="button"
                className="btn btn-sm btn-outline"
                onClick={onApriArchivioPubblico}
              >
                ← Torna all&apos;Archivio Pubblico
              </button>
            )}
          </div>
        </div>

        {modalita === 'i_miei_post' && (
          <div
            style={{
              display: 'grid',
              gap: '12px',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
            }}
          >
            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '4px',
              }}
            >
              <span className="card-meta">Post pubblicati</span>
              <strong className="mono-num" style={{ fontSize: '1.35rem' }}>
                {elencoBase.length}
              </strong>
              <span className="card-meta">
                {totaleQuizPubblicati} quiz · {totaleMaterialiPubblicati} materiali
              </span>
            </div>

            <div
              style={{
                padding: '12px 14px',
                borderRadius: 'var(--radius-md)',
                backgroundColor: 'var(--bg-primary)',
                border: '1px solid var(--border-color)',
                display: 'grid',
                gap: '4px',
              }}
            >
              <span className="card-meta">Like totali ricevuti</span>
              <strong
                className="mono-num"
                style={{ fontSize: '1.35rem', color: 'var(--accent-primary-text)' }}
              >
                {totaleLikeRicevuti} Like
              </strong>
              <span className="card-meta">Su tutti i tuoi contenuti pubblicati</span>
            </div>
          </div>
        )}

        {/* FILTRO TIPOLOGIA (TUTTI / QUIZ / MATERIALI) */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: '10px',
          }}
        >
          <div
            role="group"
            aria-label="Filtra per tipo di post"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
          >
            {(
              [
                { id: 'tutti', label: `Tutti (${elencoBase.length})` },
                {
                  id: 'quiz',
                  label: `Solo Quiz (${elencoBase.filter((p) => p.tipo === 'quiz').length})`,
                },
                {
                  id: 'materiali',
                  label: `Solo Materiali (${
                    elencoBase.filter((p) => p.tipo === 'materiale').length
                  })`,
                },
              ] as const
            ).map((opz) => (
              <button
                key={opz.id}
                type="button"
                className={`btn btn-sm ${filtroTipo === opz.id ? 'btn-primary' : 'btn-outline'}`}
                aria-pressed={filtroTipo === opz.id}
                onClick={() => setFiltroTipo(opz.id)}
                style={{ borderRadius: '999px', padding: '6px 14px' }}
              >
                {opz.label}
              </button>
            ))}
          </div>

          <input
            type="search"
            className="form-input"
            style={{ width: 'auto', minWidth: '240px', flex: '1 1 240px', maxWidth: '340px' }}
            placeholder="Cerca per titolo, docente o scuola..."
            aria-label="Cerca tra i post"
            value={ricerca}
            onChange={(e) => setRicerca(e.target.value)}
          />
        </div>

        {/* FILTRO PER MATERIA */}
        <div style={{ display: 'grid', gap: '6px' }}>
          <span className="card-meta" style={{ fontWeight: 700 }}>
            Filtra per materia
          </span>
          <div
            role="group"
            aria-label="Filtra per materia"
            style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}
          >
            <button
              type="button"
              className={`btn btn-sm ${
                filtroMateria === 'tutte' ? 'btn-primary' : 'btn-outline'
              }`}
              aria-pressed={filtroMateria === 'tutte'}
              onClick={() => setFiltroMateria('tutte')}
              style={{ borderRadius: '999px', padding: '5px 12px' }}
            >
              Tutte le materie
            </button>
            {materieDisponibili.map((mat) => {
              const attiva =
                filtroMateria !== 'tutte' &&
                generaMateriaId(filtroMateria) === generaMateriaId(mat);
              return (
                <button
                  key={mat}
                  type="button"
                  className={`btn btn-sm ${attiva ? 'btn-primary' : 'btn-outline'}`}
                  aria-pressed={attiva}
                  onClick={() => setFiltroMateria(mat)}
                  style={{ borderRadius: '999px', padding: '5px 12px' }}
                >
                  {mat}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {feedbackBozza && (
        <div role="status" className="quiz-feedback correct" style={{ marginTop: 0 }}>
          {feedbackBozza}
        </div>
      )}

      {postFiltrati.length === 0 ? (
        <div className="card empty-bento" style={{ textAlign: 'center', padding: '26px' }}>
          Nessun post trovato per i filtri selezionati.
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gap: '12px',
            gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 320px), 1fr))',
          }}
        >
          {postFiltrati.map((post) => (
            <article
              key={post.chiave}
              className="card"
              style={{
                display: 'grid',
                gap: '10px',
                alignContent: 'space-between',
              }}
            >
              <div style={{ display: 'grid', gap: '8px' }}>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center' }}>
                    <span className="subject-tag">
                      {post.tipo === 'quiz' ? 'Quiz' : 'Materiale'}
                    </span>
                    <span className="value-pill">{post.materia}</span>
                    {modalita === 'archivio_pubblico' && post.isAltraScuola && (
                      <span className="inline-pill-muted">Altra scuola</span>
                    )}
                    {modalita === 'i_miei_post' && (
                      <span className="inline-pill-muted">{post.etichettaVisibilita}</span>
                    )}
                  </div>
                </div>

                <h2 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--text-primary)' }}>
                  {post.titolo}
                </h2>

                <div className="card-meta">
                  <strong>{post.docenteNome}</strong> · {post.nomeIstituto}
                </div>

                <p style={{ margin: 0, fontSize: '0.92rem', color: 'var(--text-secondary)' }}>
                  {post.descrizione}
                </p>

                <span className="card-meta" style={{ fontSize: '0.82rem' }}>
                  {post.dettaglioSecondario}
                </span>
              </div>

              <div
                style={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: '8px',
                  paddingTop: '10px',
                  borderTop: '1px solid var(--border-color)',
                }}
              >
                {modalita === 'archivio_pubblico' ? (
                  <>
                    <button
                      type="button"
                      className={`btn btn-sm ${
                        post.piaciuto ? 'btn-primary' : 'btn-outline'
                      }`}
                      aria-pressed={post.piaciuto}
                      onClick={() => toggleLikePost(post)}
                    >
                      {post.piaciuto ? '♥ Ti piace' : '♡ Metti Like'} ({post.likes})
                    </button>

                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => salvaInBozza(post)}
                    >
                      Salva in archivio privato
                    </button>
                  </>
                ) : (
                  <div
                    style={{
                      width: '100%',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: '8px',
                    }}
                  >
                    <span className="score-badge mono-num">
                      ♥ {post.likes} {post.likes === 1 ? 'Like ricevuto' : 'Like ricevuti'}
                    </span>
                    <span className="card-meta">
                      {post.pubblico ? 'Visibile nell’Archivio Pubblico' : 'Solo classe assegnata'}
                    </span>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
