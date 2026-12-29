import { useEffect, useRef, useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DsaProvider, useDsa } from './context/DsaContext';
import { DidatticaProvider, useDidattica } from './context/DidatticaContext';
import { Sidebar } from './components/dsa-tools/Sidebar';
import { ReadingRuler } from './components/dsa-tools/ReadingRuler';
import { SupportCalculator } from './components/dsa-tools/SupportCalculator';
import { OnboardingDsaModal } from './components/dsa-tools/OnboardingDsaModal';
import { Topbar } from './components/dsa-tools/Topbar';
import type { SezioneAttiva } from './components/dsa-tools/Topbar';
import { BadgeView } from './components/dsa-tools/BadgeView';
import { ArchivioPubblicoView } from './components/dsa-tools/ArchivioPubblicoView';
import { ProfiloStudenteView } from './components/dsa-tools/ProfiloStudenteView';
import { AvvisiDocenteView } from './components/dsa-tools/AvvisiDocenteView';
import { ProvaStrumentiView } from './components/dsa-tools/ProvaStrumentiView';
import { DocenteCreaClasseView } from './components/docente/DocenteCreaClasseView';
import { DocenteClasseMaterialiView } from './components/docente/DocenteClasseMaterialiView';
import { DocenteClasseQuizView } from './components/docente/DocenteClasseQuizView';
import { DocenteBozzeView } from './components/docente/DocenteBozzeView';
import { DocenteCreaMaterialeView } from './components/docente/DocenteCreaMaterialeView';
import { DocenteCreaQuizView } from './components/docente/DocenteCreaQuizView';
import { DocenteArchivioPubblicoView } from './components/docente/DocenteArchivioPubblicoView';
import { DocenteArchivioPrivatoView } from './components/docente/DocenteArchivioPrivatoView';
import { DocenteComunicazioniView } from './components/docente/DocenteComunicazioniView';
import { FamigliaDashboardView } from './components/famiglia/FamigliaDashboardView';
import { FamigliaAndamentoView } from './components/famiglia/FamigliaAndamentoView';
import { FamigliaComunicazioniView } from './components/famiglia/FamigliaComunicazioniView';
import { FamigliaAggiungiStudenteView } from './components/famiglia/FamigliaAggiungiStudenteView';
import { LoginPage } from './pages/LoginPage';
import { LezioniPage } from './pages/LezioniPage';
import { QuizPage } from './pages/QuizPage';
import { ChatPage } from './pages/ChatPage';
import { ChatPrivatePage } from './pages/ChatPrivatePage';
import { generaMateriaId } from './context/DidatticaContext';
import type { NavigazioneDocente, NavigazioneFamiglia } from './types/models';
import type {
  ConfigurazioneStrumentiDsa,
  EsitoConfigurazioneOnboarding,
} from './data/quizOnboarding';

function AreaAutenticata() {
  const {
    utente,
    ruolo,
    istitutoAttivo,
    classeAttiva,
    materieAttive,
    figlioAttivo,
    riapriOnboardingStudente,
  } = useAuth();
  const {
    gruppiClasse,
    ottieniMaterieStudente,
    registraSessioneStrumentiCompensativi,
  } = useDidattica();
  const { fermaLettura, sessioniConsecutiveDsa, calcolatriceAttiva } = useDsa();

  const vociMaterieStudente =
    ruolo === 'studente' && istitutoAttivo?.id && (classeAttiva ?? utente?.classe ?? utente?.id)
      ? ottieniMaterieStudente({
          istitutoId: istitutoAttivo.id,
          classe: classeAttiva ?? utente?.classe ?? '2A',
          studenteId: utente?.id,
          studenteNome: utente?.nome,
          studenteEmail: utente?.email,
        })
      : [];

  const listaMaterieStudente =
    vociMaterieStudente.length > 0
      ? vociMaterieStudente.map((v) => v.materia)
      : materieAttive.length > 0
        ? materieAttive
        : ['Scienze', 'Matematica', 'Italiano', 'Inglese'];

  const [sezioneAttiva, setSezioneAttiva] = useState<SezioneAttiva>('lezioni');
  const [materiaSelezionata, setMateriaSelezionata] = useState<string>(
    listaMaterieStudente[0]
  );
  const [gruppoStudenteAttivo, setGruppoStudenteAttivo] = useState<string | null>(
    () => vociMaterieStudente[0]?.gruppi?.[0]?.nome ?? null
  );
  const [badgeStudenteAttivi, setBadgeStudenteAttivi] = useState(false);
  const [archivioPubblicoAttivo, setArchivioPubblicoAttivo] = useState(false);
  const [profiloStudenteAttivo, setProfiloStudenteAttivo] = useState(false);
  const [avvisiDocenteAttivi, setAvvisiDocenteAttivi] = useState(false);
  const [tabDocenteQuizRichiesto, setTabDocenteQuizRichiesto] = useState<
    'consegne' | null
  >(null);

  const istitutoDocenteId = istitutoAttivo?.id ?? 'ist-salvemini';
  const docenteId = utente?.id ?? 'doc-1';
  const gruppiDocenteIstituto = gruppiClasse.filter(
    (g) =>
      g.istitutoId === istitutoDocenteId &&
      (!g.docenteId || g.docenteId === docenteId)
  );
  const primaMateriaDocente =
    materieAttive[0] ?? gruppiDocenteIstituto[0]?.materia ?? 'Scienze';
  const primoGruppoDocente = gruppiDocenteIstituto.find(
    (g) =>
      (g.materiaId ?? generaMateriaId(g.materia)) ===
      generaMateriaId(primaMateriaDocente)
  );

  const [navigazioneDocente, setNavigazioneDocente] = useState<NavigazioneDocente>(() =>
    primoGruppoDocente
      ? {
          materia: primaMateriaDocente,
          vista: 'classe_materiale',
          classeId: primoGruppoDocente.nome,
          gruppoId: primoGruppoDocente.id,
        }
      : {
          materia: primaMateriaDocente,
          vista: 'crea_classe',
        }
  );
  const [istitutoDocentePrec, setIstitutoDocentePrec] = useState(istitutoDocenteId);
  if (ruolo === 'docente' && istitutoDocentePrec !== istitutoDocenteId) {
    setIstitutoDocentePrec(istitutoDocenteId);
    setNavigazioneDocente(
      primoGruppoDocente
        ? {
            materia: primaMateriaDocente,
            vista: 'classe_materiale',
            classeId: primoGruppoDocente.nome,
            gruppoId: primoGruppoDocente.id,
          }
        : {
            materia: primaMateriaDocente,
            vista: 'crea_classe',
          }
    );
  }
  const [navigazioneFamiglia, setNavigazioneFamiglia] = useState<NavigazioneFamiglia>(
    () => ({
      figlioId: figlioAttivo?.id,
      vista: 'dashboard',
    })
  );
  const [sidebarAperta, setSidebarAperta] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth > 960 : true
  );
  const [focusProfiloTrigger, setFocusProfiloTrigger] = useState(0);
  const fermaLetturaRef = useRef(fermaLettura);

  const materiaAttiva = listaMaterieStudente.includes(materiaSelezionata)
    ? materiaSelezionata
    : listaMaterieStudente[0];

  useEffect(() => {
    fermaLetturaRef.current = fermaLettura;
  }, [fermaLettura]);

  useEffect(() => {
    return () => {
      fermaLetturaRef.current();
    };
  }, []);

  useEffect(() => {
    if (ruolo !== 'studente' || !utente?.id || sessioniConsecutiveDsa < 3) return;
    const idStud = utente.id;
    const nomeStud = utente.nome;
    const emailStud = utente.email;
    const istStud = istitutoAttivo?.id;
    const timer = window.setTimeout(() => {
      registraSessioneStrumentiCompensativi({
        studenteId: idStud,
        studenteNome: nomeStud,
        studenteEmail: emailStud,
        istitutoId: istStud,
        sessioniConsecutive: sessioniConsecutiveDsa,
        sogliaK: 3,
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [
    ruolo,
    utente?.id,
    utente?.nome,
    utente?.email,
    istitutoAttivo?.id,
    sessioniConsecutiveDsa,
    registraSessioneStrumentiCompensativi,
  ]);

  const chiudiSidebarSuMobile = () => {
    if (window.innerWidth <= 960) {
      setSidebarAperta(false);
    }
  };

  const gestisciCambioSezione = (nuovaSezione: SezioneAttiva) => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(nuovaSezione === 'badge');
    setArchivioPubblicoAttivo(nuovaSezione === 'archivio_pubblico');
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    if (nuovaSezione !== 'quiz') {
      setTabDocenteQuizRichiesto(null);
    }
    setSezioneAttiva(nuovaSezione);
    window.scrollTo({ top: 0 });
  };

  const gestisciSelezionaMateria = (materia: string) => {
    setMateriaSelezionata(materia);
    const voce = vociMaterieStudente.find((v) => v.materia === materia);
    setGruppoStudenteAttivo(voce?.gruppi?.[0]?.nome ?? null);
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
  };

  const gestisciSelezionaGruppoStudente = (
    materia: string,
    gruppoNome: string,
    sezione: SezioneAttiva
  ) => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setMateriaSelezionata(materia);
    setGruppoStudenteAttivo(gruppoNome);
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    setSezioneAttiva(sezione);
    window.scrollTo({ top: 0 });
  };

  const gestisciApriChatPrivate = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    setSezioneAttiva('chat_private');
    window.scrollTo({ top: 0 });
  };

  const gestisciApriBadgeStudente = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(true);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    setSezioneAttiva('badge');
    window.scrollTo({ top: 0 });
  };

  const gestisciApriArchivioPubblico = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(true);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(false);
    setSezioneAttiva('archivio_pubblico');
    window.scrollTo({ top: 0 });
  };

  const gestisciApriProfiloStudente = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(false);
    setArchivioPubblicoAttivo(false);
    setProfiloStudenteAttivo(true);
    setAvvisiDocenteAttivi(false);
    window.scrollTo({ top: 0 });
  };

  const gestisciCambiaNavigazioneDocente = (nuovaNav: NavigazioneDocente) => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setAvvisiDocenteAttivi(nuovaNav.vista === 'avvisi');
    setNavigazioneDocente(nuovaNav);
    window.scrollTo({ top: 0 });
  };

  const gestisciCambiaNavigazioneFamiglia = (nuovaNav: NavigazioneFamiglia) => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setNavigazioneFamiglia(nuovaNav);
    window.scrollTo({ top: 0 });
  };

  const gestisciApriAvvisiDocente = () => {
    chiudiSidebarSuMobile();
    fermaLettura();
    setBadgeStudenteAttivi(false);
    setProfiloStudenteAttivo(false);
    setAvvisiDocenteAttivi(true);
    setNavigazioneDocente((prev) => ({ ...prev, vista: 'avvisi' }));
    window.scrollTo({ top: 0 });
  };

  const gestisciApriConsegneQuizDocente = () => {
    fermaLettura();
    setAvvisiDocenteAttivi(false);
    if (primoGruppoDocente) {
      setNavigazioneDocente({
        materia: primoGruppoDocente.materia,
        vista: 'classe_quiz',
        classeId: primoGruppoDocente.nome,
        gruppoId: primoGruppoDocente.id,
      });
    } else {
      setTabDocenteQuizRichiesto('consegne');
      setSezioneAttiva('quiz');
    }
    window.scrollTo({ top: 0 });
  };

  const gestisciApriImpostazioni = () => {
    setSidebarAperta(true);
    setFocusProfiloTrigger((prev) => prev + 1);
  };

  const chiaveContestoPagina = `${istitutoAttivo?.id ?? ''}-${figlioAttivo?.nome ?? ''}-${utente?.id ?? ''}`;

  const renderContenutoPrincipale = () => {
    if (ruolo === 'studente' && profiloStudenteAttivo) {
      return (
        <ProfiloStudenteView
          onApriBadge={gestisciApriBadgeStudente}
          onRiapriOnboarding={riapriOnboardingStudente}
        />
      );
    }

    if (
      ruolo === 'studente' &&
      (archivioPubblicoAttivo || sezioneAttiva === 'archivio_pubblico')
    ) {
      return <ArchivioPubblicoView />;
    }

    if (ruolo === 'studente' && (badgeStudenteAttivi || sezioneAttiva === 'badge')) {
      return <BadgeView onApriProfilo={gestisciApriProfiloStudente} />;
    }

    if (ruolo === 'docente') {
      if (avvisiDocenteAttivi || navigazioneDocente.vista === 'avvisi') {
        return (
          <AvvisiDocenteView
            onApriConsegneQuiz={gestisciApriConsegneQuizDocente}
            onApriComunicazioniFamiglia={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'comunicazioni',
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'archivio_privato') {
        const materieDoc = Array.from(
          new Set([
            ...(materieAttive.length > 0
              ? materieAttive
              : ['Scienze', 'Matematica']),
            ...gruppiDocenteIstituto.map((g) => g.materia),
          ])
        );
        return (
          <DocenteArchivioPrivatoView
            key={`arch-priv-${istitutoDocenteId}-${navigazioneDocente.tabArchivioPrivato ?? 'miei'}`}
            materieDocente={materieDoc}
            materiaIniziale={navigazioneDocente.materia}
            tabIniziale={navigazioneDocente.tabArchivioPrivato ?? 'miei'}
            materialeDaModificareId={navigazioneDocente.materialeDaModificareId}
            quizDaModificareId={navigazioneDocente.quizDaModificareId}
          />
        );
      }

      if (navigazioneDocente.vista === 'prova_strumenti') {
        return <ProvaStrumentiView />;
      }

      if (navigazioneDocente.vista === 'chat_private') {
        return <ChatPrivatePage />;
      }

      if (navigazioneDocente.vista === 'archivio_pubblico') {
        return (
          <DocenteArchivioPubblicoView
            modalita="archivio_pubblico"
            onApriMieiPost={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'i_miei_post',
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'i_miei_post') {
        return (
          <DocenteArchivioPubblicoView
            modalita="i_miei_post"
            onApriArchivioPubblico={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'archivio_pubblico',
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'comunicazioni') {
        return (
          <DocenteComunicazioniView materia={navigazioneDocente.materia} />
        );
      }

      if (navigazioneDocente.vista === 'crea_classe') {
        return (
          <DocenteCreaClasseView
            key={`crea-cls-${istitutoDocenteId}-${navigazioneDocente.materia}`}
            materia={navigazioneDocente.materia}
            onClasseCreata={(gruppo) =>
              gestisciCambiaNavigazioneDocente({
                materia: gruppo.materia,
                vista: 'classe_materiale',
                classeId: gruppo.nome,
                gruppoId: gruppo.id,
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'classe_chat') {
        return (
          <ChatPage
            materiaAttiva={navigazioneDocente.materia}
            classeDocenteAttiva={navigazioneDocente.classeId}
            studenteChatIniziale={navigazioneDocente.studenteChatNome}
            onGruppoEliminato={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'crea_classe',
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'classe_materiale') {
        return (
          <DocenteClasseMaterialiView
            key={`mat-${istitutoDocenteId}-${navigazioneDocente.materia}-${navigazioneDocente.classeId ?? ''}`}
            materia={navigazioneDocente.materia}
            classeId={navigazioneDocente.classeId ?? primoGruppoDocente?.nome ?? '2A'}
            onModificaMateriale={(materialeId) =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'archivio_privato',
                tabArchivioPrivato: 'crea_materiale',
                materialeDaModificareId: materialeId,
              })
            }
            onApriCreaMateriale={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'archivio_privato',
                tabArchivioPrivato: 'crea_materiale',
              })
            }
            onGruppoEliminato={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'crea_classe',
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'classe_quiz') {
        return (
          <DocenteClasseQuizView
            key={`qz-${istitutoDocenteId}-${navigazioneDocente.materia}-${navigazioneDocente.classeId ?? ''}`}
            materia={navigazioneDocente.materia}
            classeId={navigazioneDocente.classeId ?? primoGruppoDocente?.nome ?? '2A'}
            onApriCreaQuiz={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'archivio_privato',
                tabArchivioPrivato: 'crea_quiz',
              })
            }
            onModificaQuiz={(quizId) =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'archivio_privato',
                tabArchivioPrivato: 'crea_quiz',
                quizDaModificareId: quizId,
              })
            }
            onApriChatPrivataStudente={(studenteNome) =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'classe_chat',
                classeId:
                  navigazioneDocente.classeId ?? primoGruppoDocente?.nome ?? '2A',
                gruppoId: navigazioneDocente.gruppoId,
                studenteChatNome: studenteNome,
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'bozze_materiali') {
        return (
          <DocenteBozzeView
            key={`boz-mat-${istitutoDocenteId}-${navigazioneDocente.materia}`}
            materia={navigazioneDocente.materia}
            tipo="materiali"
            onModificaMateriale={(materialeId) =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'crea_materiale',
                materialeDaModificareId: materialeId,
              })
            }
            onApriCrea={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'crea_materiale',
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'bozze_quiz') {
        return (
          <DocenteBozzeView
            key={`boz-qz-${istitutoDocenteId}-${navigazioneDocente.materia}`}
            materia={navigazioneDocente.materia}
            tipo="quiz"
            onModificaQuiz={(quizId) =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'crea_quiz',
                quizDaModificareId: quizId,
              })
            }
            onApriCrea={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'crea_quiz',
              })
            }
          />
        );
      }

      if (navigazioneDocente.vista === 'crea_materiale') {
        return (
          <DocenteCreaMaterialeView
            key={
              navigazioneDocente.materialeDaModificareId ??
              `new-mat-${navigazioneDocente.materia}`
            }
            materia={navigazioneDocente.materia}
            materialeIdIniziale={navigazioneDocente.materialeDaModificareId}
            onApriBozze={() =>
              gestisciCambiaNavigazioneDocente({
                materia: navigazioneDocente.materia,
                vista: 'bozze_materiali',
              })
            }
          />
        );
      }

      return (
        <DocenteCreaQuizView
          key={
            navigazioneDocente.quizDaModificareId ??
            `new-quiz-${navigazioneDocente.materia}`
          }
          materia={navigazioneDocente.materia}
          quizIdIniziale={navigazioneDocente.quizDaModificareId}
          onApriBozze={() =>
            gestisciCambiaNavigazioneDocente({
              materia: navigazioneDocente.materia,
              vista: 'bozze_quiz',
            })
          }
        />
      );
    }

    if (ruolo === 'famiglia') {
      if (navigazioneFamiglia.vista === 'prova_strumenti') {
        return <ProvaStrumentiView />;
      }
      if (navigazioneFamiglia.vista === 'aggiungi_studente') {
        return (
          <FamigliaAggiungiStudenteView
            onStudenteAggiunto={(figlioId) =>
              gestisciCambiaNavigazioneFamiglia({
                figlioId,
                vista: 'dashboard',
              })
            }
          />
        );
      }
      if (navigazioneFamiglia.vista === 'andamento') {
        return <FamigliaAndamentoView />;
      }
      if (navigazioneFamiglia.vista === 'comunicazioni') {
        return <FamigliaComunicazioniView />;
      }
      return (
        <FamigliaDashboardView
          onApriAndamento={() =>
            gestisciCambiaNavigazioneFamiglia({
              figlioId: figlioAttivo?.id,
              vista: 'andamento',
            })
          }
          onApriComunicazioni={() =>
            gestisciCambiaNavigazioneFamiglia({
              figlioId: figlioAttivo?.id,
              vista: 'comunicazioni',
            })
          }
        />
      );
    }

    if (sezioneAttiva === 'chat_private') {
      return <ChatPrivatePage />;
    }

    if (sezioneAttiva === 'quiz') {
      return (
        <QuizPage
          materiaAttiva={ruolo === 'studente' ? materiaAttiva : undefined}
          gruppoStudenteAttivo={
            ruolo === 'studente' ? (gruppoStudenteAttivo ?? undefined) : undefined
          }
          tabDocenteIniziale={tabDocenteQuizRichiesto ?? undefined}
          onConsumaTabDocente={() => setTabDocenteQuizRichiesto(null)}
          onApriBadge={gestisciApriBadgeStudente}
          onApriChatDocente={
            ruolo === 'studente'
              ? () => gestisciCambioSezione('chat')
              : undefined
          }
        />
      );
    }

    if (sezioneAttiva === 'chat') {
      return (
        <ChatPage
          materiaAttiva={ruolo === 'studente' ? materiaAttiva : undefined}
          gruppoStudenteAttivo={
            ruolo === 'studente' ? (gruppoStudenteAttivo ?? undefined) : undefined
          }
        />
      );
    }

    return (
      <LezioniPage
        materiaAttiva={ruolo === 'studente' ? materiaAttiva : undefined}
        gruppoStudenteAttivo={
          ruolo === 'studente' ? (gruppoStudenteAttivo ?? undefined) : undefined
        }
      />
    );
  };

  return (
    <div className="bento-shell">
      <a href="#contenuto-principale" className="skip-link">
        Salta al contenuto principale
      </a>

      <Sidebar
        aperta={sidebarAperta}
        onEspandi={() => setSidebarAperta(true)}
        onChiudi={() => setSidebarAperta(false)}
        sezioneAttiva={sezioneAttiva}
        onCambiaSezione={gestisciCambioSezione}
        focusProfiloTrigger={focusProfiloTrigger}
        materiaAttiva={ruolo === 'studente' ? materiaAttiva : null}
        onSelezionaMateria={gestisciSelezionaMateria}
        gruppoStudenteAttivo={ruolo === 'studente' ? gruppoStudenteAttivo : null}
        onSelezionaGruppoStudente={gestisciSelezionaGruppoStudente}
        onApriChatPrivate={gestisciApriChatPrivate}
        badgeStudenteAttivi={badgeStudenteAttivi}
        onApriBadgeStudente={gestisciApriBadgeStudente}
        archivioPubblicoAttivo={archivioPubblicoAttivo}
        onApriArchivioPubblico={gestisciApriArchivioPubblico}
        profiloStudenteAttivo={profiloStudenteAttivo}
        onApriProfiloStudente={gestisciApriProfiloStudente}
        avvisiDocenteAttivi={avvisiDocenteAttivi}
        onApriAvvisiDocente={gestisciApriAvvisiDocente}
        navigazioneDocente={ruolo === 'docente' ? navigazioneDocente : undefined}
        onCambiaNavigazioneDocente={
          ruolo === 'docente' ? gestisciCambiaNavigazioneDocente : undefined
        }
        navigazioneFamiglia={ruolo === 'famiglia' ? navigazioneFamiglia : undefined}
        onCambiaNavigazioneFamiglia={
          ruolo === 'famiglia' ? gestisciCambiaNavigazioneFamiglia : undefined
        }
        onRiapriOnboarding={
          ruolo === 'studente' ? riapriOnboardingStudente : undefined
        }
      />

      <div className="content-column">
        <Topbar
          sezioneAttiva={sezioneAttiva}
          sidebarAperta={sidebarAperta}
          onToggleSidebar={() => setSidebarAperta((prev) => !prev)}
          onApriImpostazioni={gestisciApriImpostazioni}
          materiaAttiva={ruolo === 'studente' ? materiaAttiva : null}
          gruppoStudenteAttivo={ruolo === 'studente' ? gruppoStudenteAttivo : null}
          badgeStudenteAttivi={badgeStudenteAttivi}
          archivioPubblicoAttivo={archivioPubblicoAttivo}
          profiloStudenteAttivo={profiloStudenteAttivo}
          onApriProfiloStudente={
            ruolo === 'studente' ? gestisciApriProfiloStudente : undefined
          }
          avvisiDocenteAttivi={avvisiDocenteAttivi}
          onApriAvvisiDocente={
            ruolo === 'docente' ? gestisciApriAvvisiDocente : undefined
          }
          navigazioneDocente={ruolo === 'docente' ? navigazioneDocente : undefined}
          navigazioneFamiglia={ruolo === 'famiglia' ? navigazioneFamiglia : undefined}
        />
        <ReadingRuler />
        {ruolo === 'studente' && calcolatriceAttiva && (
          <SupportCalculator mode="floating" />
        )}

        <main
          key={chiaveContestoPagina}
          id="contenuto-principale"
          tabIndex={-1}
          className="bento-main"
        >
          {renderContenutoPrincipale()}
        </main>
      </div>
    </div>
  );
}

function ContenutoApplicazione() {
  const { isAutenticato, caricamentoSessione, ruolo, utente, figlioAttivo } = useAuth();
  const { impostaUtenteDsaAttivo } = useDsa();
  const { aggiornaStrumentiGlobaliStudente } = useDidattica();

  useEffect(() => {
    if (!isAutenticato || !utente) {
      impostaUtenteDsaAttivo(null);
      return;
    }
    const idTarget = ruolo === 'famiglia' ? (figlioAttivo?.id ?? utente.id) : utente.id;
    impostaUtenteDsaAttivo(idTarget, figlioAttivo?.onboardingCompletato);
  }, [
    isAutenticato,
    utente,
    ruolo,
    figlioAttivo?.id,
    figlioAttivo?.onboardingCompletato,
    impostaUtenteDsaAttivo,
  ]);

  if (caricamentoSessione) {
    return (
      <div
        className="bento-shell"
        style={{
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '24px',
        }}
      >
        <div className="card" role="status" aria-live="polite">
          Caricamento sessione LumEdu...
        </div>
      </div>
    );
  }

  if (!isAutenticato) {
    return <LoginPage />;
  }

  if (ruolo === 'studente' && figlioAttivo && !figlioAttivo.onboardingCompletato) {
    const gestisciSalvaStrumenti = (
      _esito: EsitoConfigurazioneOnboarding,
      strumentiFinali: ConfigurazioneStrumentiDsa
    ) => {
      if (utente?.id) {
        aggiornaStrumentiGlobaliStudente(utente.id, strumentiFinali);
      }
    };

    return (
      <div className="bento-shell onboarding-shell">
        <main id="contenuto-principale" tabIndex={-1}>
          <OnboardingDsaModal onSalvaStrumenti={gestisciSalvaStrumenti} />
        </main>
      </div>
    );
  }

  const chiaveSessione = `${utente?.id ?? ''}-${ruolo}`;
  return <AreaAutenticata key={chiaveSessione} />;
}

export default function App() {
  return (
    <AuthProvider>
      <DsaProvider>
        <DidatticaProvider>
          <ContenutoApplicazione />
        </DidatticaProvider>
      </DsaProvider>
    </AuthProvider>
  );
}
