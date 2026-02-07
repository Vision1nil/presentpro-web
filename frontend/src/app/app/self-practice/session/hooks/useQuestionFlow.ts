"use client";

import { useCallback, useRef, useState, type MutableRefObject } from "react";
import type { InterviewQuestion, QuestionTiming } from "@/lib/types/drills";

interface UseQuestionFlowParams {
  interviewQuestions: InterviewQuestion[];
  sessionStartTimeRef: MutableRefObject<number | null>;
}

interface UseQuestionFlowResult {
  currentQuestionIndex: number;
  isQuestionModalVisible: boolean;
  isInterviewQuestionFlow: boolean;
  isLastQuestion: boolean;
  startQuestionFlow: () => void;
  handleDismissQuestion: () => void;
  handleShowQuestion: () => void;
  handleNextQuestion: () => void;
  getFinalQuestionTimings: () => QuestionTiming[];
}

export function useQuestionFlow({
  interviewQuestions,
  sessionStartTimeRef,
}: UseQuestionFlowParams): UseQuestionFlowResult {
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [isQuestionModalVisible, setIsQuestionModalVisible] = useState(false);
  const [questionTimings, setQuestionTimings] = useState<QuestionTiming[]>([]);
  const questionStartTimeRef = useRef<number>(0);
  const isTransitioningQuestionRef = useRef(false);

  const isInterviewQuestionFlow = interviewQuestions.length > 0;
  const isLastQuestion = isInterviewQuestionFlow
    ? currentQuestionIndex >= interviewQuestions.length - 1
    : false;

  const startQuestionFlow = useCallback(() => {
    if (!isInterviewQuestionFlow) return;
    setCurrentQuestionIndex(0);
    setIsQuestionModalVisible(true);
    questionStartTimeRef.current = 0;
  }, [isInterviewQuestionFlow]);

  const handleDismissQuestion = useCallback(() => {
    setIsQuestionModalVisible(false);
  }, []);

  const handleShowQuestion = useCallback(() => {
    setIsQuestionModalVisible(true);
  }, []);

  const handleNextQuestion = useCallback(() => {
    // Guard against rapid clicks causing race conditions.
    if (!sessionStartTimeRef.current || isTransitioningQuestionRef.current) return;
    if (currentQuestionIndex >= interviewQuestions.length) return;

    isTransitioningQuestionRef.current = true;

    const currentTime = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
    const currentQuestion = interviewQuestions[currentQuestionIndex];

    const timing: QuestionTiming = {
      questionNumber: currentQuestionIndex + 1,
      questionText: currentQuestion.text,
      questionType: currentQuestion.type,
      startTime: questionStartTimeRef.current,
      endTime: currentTime,
      durationSeconds: currentTime - questionStartTimeRef.current,
    };

    setQuestionTimings((prev) => [...prev, timing]);

    const nextIndex = currentQuestionIndex + 1;
    if (nextIndex < interviewQuestions.length) {
      setCurrentQuestionIndex(nextIndex);
      setIsQuestionModalVisible(true);
      questionStartTimeRef.current = currentTime;
    }

    setTimeout(() => {
      isTransitioningQuestionRef.current = false;
    }, 300);
  }, [currentQuestionIndex, interviewQuestions, sessionStartTimeRef]);

  const getFinalQuestionTimings = useCallback((): QuestionTiming[] => {
    let finalQuestionTimings = questionTimings;
    if (
      isInterviewQuestionFlow &&
      sessionStartTimeRef.current &&
      currentQuestionIndex < interviewQuestions.length
    ) {
      const currentTime = Math.floor((Date.now() - sessionStartTimeRef.current) / 1000);
      const currentQuestion = interviewQuestions[currentQuestionIndex];
      const finalTiming: QuestionTiming = {
        questionNumber: currentQuestionIndex + 1,
        questionText: currentQuestion.text,
        questionType: currentQuestion.type,
        startTime: questionStartTimeRef.current,
        endTime: currentTime,
        durationSeconds: currentTime - questionStartTimeRef.current,
      };
      finalQuestionTimings = [...questionTimings, finalTiming];
    }
    return finalQuestionTimings;
  }, [
    questionTimings,
    isInterviewQuestionFlow,
    sessionStartTimeRef,
    currentQuestionIndex,
    interviewQuestions,
  ]);

  return {
    currentQuestionIndex,
    isQuestionModalVisible,
    isInterviewQuestionFlow,
    isLastQuestion,
    startQuestionFlow,
    handleDismissQuestion,
    handleShowQuestion,
    handleNextQuestion,
    getFinalQuestionTimings,
  };
}
