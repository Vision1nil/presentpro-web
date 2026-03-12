"use client";

import { useMemo, useState, useTransition } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import SearchInput from "@/components/ui/search-input";
import { INTERVIEW_SCENARIOS, searchScenarios } from "@/lib/data/interview-scenarios";
import { DECA_ROLEPLAYS, searchRoleplays } from "@/lib/data/deca-roleplays";
import { generateAIScenario } from "@/lib/services/api";
import {
  DECA_CLUSTERS,
  INTERVIEW_CATEGORIES,
  getEventsForCluster,
  type DecaDrillCluster,
  type DecaEvent,
  type GenerateAIScenarioRequest,
  type GeneratedAIScenario,
  type GeneratedInterviewQuestionCount,
  type InterviewCategory,
  type ScenarioMode,
} from "@/lib/types/drills";
import { GeneratedScenarioPreview } from "./GeneratedScenarioPreview";
import { createGeneratedScenarioDraft, getGeneratedScenarioLaunchPath } from "./generatedScenarioDraft";
import styles from "./aiScenarios.module.css";

type ScenarioBranch = "interview" | "deca";

const INTERVIEW_CONTEXT_MAX_LENGTH = 1000;
const QUESTION_COUNT_OPTIONS: GeneratedInterviewQuestionCount[] = [3, 4, 5, 6, 7];

function StepCard({
  title,
  description,
  active,
  onClick,
}: {
  title: string;
  description: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${styles.stepCard} ${active ? styles.stepCardActive : ""}`}
    >
      <span className={styles.stepCardTitle}>{title}</span>
      <span className={styles.stepCardDescription}>{description}</span>
    </button>
  );
}

export default function AIScenarioWizard() {
  const router = useRouter();
  const [branch, setBranch] = useState<ScenarioBranch>("interview");
  const [interviewCluster, setInterviewCluster] = useState<InterviewCategory>("general");
  const [interviewMode, setInterviewMode] = useState<ScenarioMode>("prep-time");
  const [questionCount, setQuestionCount] = useState<GeneratedInterviewQuestionCount>(5);
  const [decaCluster, setDecaCluster] = useState<DecaDrillCluster>("businessManagementAdmin");
  const [decaEventCode, setDecaEventCode] = useState<DecaEvent>("HRM");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedInterviewExamples, setSelectedInterviewExamples] = useState<string[]>([]);
  const [selectedDecaExamples, setSelectedDecaExamples] = useState<string[]>([]);
  const [interviewUserContext, setInterviewUserContext] = useState("");
  const [piText, setPiText] = useState("");
  const [generatedScenario, setGeneratedScenario] = useState<GeneratedAIScenario | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isGenerating, startGenerating] = useTransition();
  const [isStarting, setIsStarting] = useState(false);

  const availableInterviewExamples = useMemo(() => {
    return searchQuery.trim()
      ? searchScenarios(searchQuery, interviewCluster, interviewMode)
      : INTERVIEW_SCENARIOS.filter(
        (scenario) => scenario.category === interviewCluster && scenario.mode === interviewMode,
      );
  }, [searchQuery, interviewCluster, interviewMode]);

  const availableDecaExamples = useMemo(() => {
    return searchQuery.trim()
      ? searchRoleplays(searchQuery, decaEventCode)
      : DECA_ROLEPLAYS.filter((roleplay) => roleplay.eventCode === decaEventCode);
  }, [searchQuery, decaEventCode]);

  const selectedInterviewScenarioObjects = useMemo(() => INTERVIEW_SCENARIOS.filter((scenario) => (
    selectedInterviewExamples.includes(scenario.id)
  )), [selectedInterviewExamples]);

  const selectedDecaRoleplayObjects = useMemo(() => DECA_ROLEPLAYS.filter((roleplay) => (
    selectedDecaExamples.includes(roleplay.id)
  )), [selectedDecaExamples]);

  const selectedEventOptions = useMemo(() => getEventsForCluster(decaCluster), [decaCluster]);

  const requestedPerformanceIndicators = useMemo(() => piText
    .split("\n")
    .map((value) => value.trim())
    .filter(Boolean)
    .slice(0, 5), [piText]);

  const toggleInterviewExample = (scenarioId: string) => {
    setGeneratedScenario(null);
    setError(null);
    setSelectedInterviewExamples((previous) => {
      if (previous.includes(scenarioId)) {
        return previous.filter((value) => value !== scenarioId);
      }
      if (previous.length >= 3) {
        return previous;
      }
      return [...previous, scenarioId];
    });
  };

  const toggleDecaExample = (roleplayId: string) => {
    setGeneratedScenario(null);
    setError(null);
    setSelectedDecaExamples((previous) => {
      if (previous.includes(roleplayId)) {
        return previous.filter((value) => value !== roleplayId);
      }
      if (previous.length >= 3) {
        return previous;
      }
      return [...previous, roleplayId];
    });
  };

  const handleGenerate = () => {
    const payload: GenerateAIScenarioRequest = branch === "interview"
      ? {
        type: "interview",
        cluster: interviewCluster,
        mode: interviewMode,
        questionCount,
        userContext: interviewUserContext.trim() ? interviewUserContext.trim() : undefined,
        selectedExamples: selectedInterviewScenarioObjects.map((scenario) => ({
          title: scenario.title,
          description: scenario.description,
          questions: scenario.questions,
        })),
      }
      : {
        type: "deca",
        cluster: decaCluster,
        eventCode: decaEventCode,
        eventName: selectedEventOptions.find((event) => event.code === decaEventCode)?.name ?? decaEventCode,
        selectedExamples: selectedDecaRoleplayObjects.map((roleplay) => ({
          title: roleplay.title,
          topic: roleplay.topic,
          description: roleplay.description,
          pdfUrl: roleplay.pdfUrl,
        })),
        requestedPerformanceIndicators: requestedPerformanceIndicators.length > 0
          ? requestedPerformanceIndicators
          : undefined,
      };

    setError(null);
    startGenerating(async () => {
      try {
        const result = await generateAIScenario(payload);
        setGeneratedScenario(result.scenario);
      } catch (generationError) {
        setGeneratedScenario(null);
        setError(generationError instanceof Error ? generationError.message : "Failed to generate scenario");
      }
    });
  };

  const handleStart = async () => {
    if (!generatedScenario) return;

    setIsStarting(true);
    try {
      const draft = createGeneratedScenarioDraft(generatedScenario);
      router.push(getGeneratedScenarioLaunchPath({
        scenario: generatedScenario,
        draftId: draft.draftId,
      }));
    } finally {
      setIsStarting(false);
    }
  };

  const canGenerate = branch === "interview"
    ? selectedInterviewExamples.length > 0
    : selectedDecaExamples.length > 0;

  return (
    <div className={styles.container}>
      <Link href="/app/drills/ai-scenarios" prefetch={false} className={styles.backLink}>
        <ArrowLeft size={16} />
        Back to Generated Drills
      </Link>

      <header className={styles.header}>
        <h1 className={styles.title}>Create AI Scenario</h1>
        <p className={styles.subtitle}>
          Generate more interview questions or DECA roleplays from the practice sets that already exist in PresentPro.
        </p>
      </header>

      <section className={styles.section}>
        <div className={styles.sectionHeader}>
          <span className={styles.stepNumber}>1</span>
          <div>
            <h2 className={styles.sectionTitle}>What do you want to generate more practice for?</h2>
            <p className={styles.sectionDescription}>Choose the branch first, then the wizard narrows the rest of the flow.</p>
          </div>
        </div>
        <div className={styles.cardGrid}>
          <StepCard
            title="Interview"
            description="Generate more questions from the existing interview scenario sets."
            active={branch === "interview"}
            onClick={() => {
              setBranch("interview");
              setGeneratedScenario(null);
              setError(null);
              setSearchQuery("");
            }}
          />
          <StepCard
            title="DECA"
            description="Generate a DECA-style roleplay from existing roleplay examples."
            active={branch === "deca"}
            onClick={() => {
              setBranch("deca");
              setGeneratedScenario(null);
              setError(null);
              setSearchQuery("");
            }}
          />
        </div>
      </section>

      {branch === "interview" && (
        <>
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.stepNumber}>2</span>
              <div>
                <h2 className={styles.sectionTitle}>Interview setup</h2>
                <p className={styles.sectionDescription}>Pick the cluster, session mode, and how many questions you want.</p>
              </div>
            </div>

            <div className={styles.cardGrid}>
              {INTERVIEW_CATEGORIES.map((category) => (
                <StepCard
                  key={category.id}
                  title={category.name}
                  description={category.description}
                  active={interviewCluster === category.id}
                  onClick={() => {
                    setInterviewCluster(category.id);
                    setGeneratedScenario(null);
                    setSelectedInterviewExamples([]);
                    setSearchQuery("");
                  }}
                />
              ))}
            </div>

            <div className={styles.inlineControls}>
              <div className={styles.chipGroup}>
                {(["prep-time", "real-time"] as ScenarioMode[]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`${styles.chip} ${interviewMode === mode ? styles.chipActive : ""}`}
                    onClick={() => {
                      setInterviewMode(mode);
                      setGeneratedScenario(null);
                      setSelectedInterviewExamples([]);
                      setSearchQuery("");
                    }}
                  >
                    {mode === "prep-time" ? "Prep Time" : "Real Time"}
                  </button>
                ))}
              </div>

              <div className={styles.chipGroup}>
                {QUESTION_COUNT_OPTIONS.map((count) => (
                  <button
                    key={count}
                    type="button"
                    className={`${styles.chip} ${questionCount === count ? styles.chipActive : ""}`}
                    onClick={() => {
                      setQuestionCount(count);
                      setGeneratedScenario(null);
                    }}
                  >
                    {count} questions
                  </button>
                ))}
              </div>
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.stepNumber}>3</span>
              <div>
                <h2 className={styles.sectionTitle}>Question focus and interview context</h2>
                <p className={styles.sectionDescription}>Optional. Describe what kind of questions you want and the context of the interview so the generator can steer the scenario more precisely.</p>
              </div>
            </div>

            <textarea
              value={interviewUserContext}
              onChange={(event) => {
                setInterviewUserContext(event.target.value.slice(0, INTERVIEW_CONTEXT_MAX_LENGTH));
                setGeneratedScenario(null);
                setError(null);
              }}
              rows={5}
              maxLength={INTERVIEW_CONTEXT_MAX_LENGTH}
              placeholder={"Example:\nSenior product analyst interview at a fintech company.\nFocus on stakeholder management, prioritization, and ambiguous cross-functional trade-offs."}
              className={styles.piInput}
            />
            <p className={styles.helperText}>
              {interviewUserContext.length} / {INTERVIEW_CONTEXT_MAX_LENGTH} characters. Add role, company, or question focus if you want the scenario to feel more specific.
            </p>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.stepNumber}>4</span>
              <div>
                <h2 className={styles.sectionTitle}>Choose up to 3 example scenarios</h2>
                <p className={styles.sectionDescription}>The generator will stay close to the tone and difficulty of the examples you select.</p>
              </div>
            </div>

            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search interview scenarios by title or topic..."
              className={styles.search}
            />

            <div className={styles.selectionMeta}>
              <span>{selectedInterviewExamples.length} of 3 selected</span>
              <span>{availableInterviewExamples.length} scenarios available</span>
            </div>

            <div className={styles.exampleList}>
              {availableInterviewExamples.map((scenario) => {
                const selected = selectedInterviewExamples.includes(scenario.id);
                const limitReached = !selected && selectedInterviewExamples.length >= 3;

                return (
                  <button
                    key={scenario.id}
                    type="button"
                    disabled={limitReached}
                    onClick={() => toggleInterviewExample(scenario.id)}
                    className={`${styles.exampleCard} ${selected ? styles.exampleCardSelected : ""}`}
                  >
                    <div className={styles.exampleHeader}>
                      <span className={styles.exampleTitle}>{scenario.title}</span>
                      <span className={styles.exampleBadge}>{scenario.questionCount}Q</span>
                    </div>
                    <p className={styles.exampleDescription}>{scenario.description}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      {branch === "deca" && (
        <>
          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.stepNumber}>2</span>
              <div>
                <h2 className={styles.sectionTitle}>DECA setup</h2>
                <p className={styles.sectionDescription}>Choose the cluster and event you want the new roleplay to target.</p>
              </div>
            </div>

            <div className={styles.cardGrid}>
              {DECA_CLUSTERS.map((cluster) => (
                <StepCard
                  key={cluster.id}
                  title={cluster.name}
                  description={cluster.description}
                  active={decaCluster === cluster.id}
                  onClick={() => {
                    setDecaCluster(cluster.id);
                    setDecaEventCode(getEventsForCluster(cluster.id)[0]?.code ?? "HRM");
                    setSelectedDecaExamples([]);
                    setGeneratedScenario(null);
                    setError(null);
                    setSearchQuery("");
                  }}
                />
              ))}
            </div>

            <div className={styles.eventRow}>
              {selectedEventOptions.map((event) => (
                <button
                  key={event.code}
                  type="button"
                  className={`${styles.eventChip} ${decaEventCode === event.code ? styles.eventChipActive : ""}`}
                  onClick={() => {
                    setDecaEventCode(event.code);
                    setSelectedDecaExamples([]);
                    setGeneratedScenario(null);
                    setSearchQuery("");
                  }}
                >
                  {event.code}
                </button>
              ))}
            </div>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.stepNumber}>3</span>
              <div>
                <h2 className={styles.sectionTitle}>Optional PI focus</h2>
                <p className={styles.sectionDescription}>Specific PIs to practice. This is still a work in progress, so leave it blank if you want the model to infer similar PIs from your examples.</p>
              </div>
            </div>

            <textarea
              value={piText}
              onChange={(event) => {
                setPiText(event.target.value);
                setGeneratedScenario(null);
              }}
              rows={5}
              placeholder={"One PI per line\nAssess company learning needs.\nDetermine learning objectives."}
              className={styles.piInput}
            />
            <p className={styles.helperText}>
              {requestedPerformanceIndicators.length} of 5 PI lines will be used. Leave this blank if you want the generator to infer similar PIs from the examples you picked.
            </p>
          </section>

          <section className={styles.section}>
            <div className={styles.sectionHeader}>
              <span className={styles.stepNumber}>4</span>
              <div>
                <h2 className={styles.sectionTitle}>Choose up to 3 example roleplays</h2>
                <p className={styles.sectionDescription}>Examples are filtered to the selected event so the roleplay stays close to the event you actually want to practice.</p>
              </div>
            </div>

            <SearchInput
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search DECA roleplays by title or topic..."
              className={styles.search}
            />

            <div className={styles.selectionMeta}>
              <span>{selectedDecaExamples.length} of 3 selected</span>
              <span>{availableDecaExamples.length} roleplays available</span>
            </div>

            <div className={styles.exampleList}>
              {availableDecaExamples.map((roleplay) => {
                const selected = selectedDecaExamples.includes(roleplay.id);
                const limitReached = !selected && selectedDecaExamples.length >= 3;

                return (
                  <button
                    key={roleplay.id}
                    type="button"
                    disabled={limitReached}
                    onClick={() => toggleDecaExample(roleplay.id)}
                    className={`${styles.exampleCard} ${selected ? styles.exampleCardSelected : ""}`}
                  >
                    <div className={styles.exampleHeader}>
                      <span className={styles.exampleTitle}>{roleplay.title}</span>
                      <span className={styles.exampleBadge}>{roleplay.eventCode}</span>
                    </div>
                    <p className={styles.exampleDescription}>{roleplay.topic}</p>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      )}

      <section className={styles.actionBar}>
        <div>
          {error && <p className={styles.error}>{error}</p>}
          {!error && <p className={styles.helperText}>The generator uses your selected examples and instructions to generate an accurate set of new questions.</p>}
        </div>
        <button
          type="button"
          className={styles.generateButton}
          onClick={handleGenerate}
          disabled={!canGenerate || isGenerating}
        >
          {isGenerating ? (
            <>
              <Loader2 size={16} className={styles.spin} />
              Generating...
            </>
          ) : (
            "Generate Scenario"
          )}
        </button>
      </section>

      {generatedScenario && (
        <GeneratedScenarioPreview
          generatedScenario={generatedScenario}
          isStarting={isStarting}
          onStart={handleStart}
          onRegenerate={handleGenerate}
          isGenerating={isGenerating}
        />
      )}
    </div>
  );
}
