import { Suspense } from "react";
import { EvaluatorPortal } from "@/components/evaluator-portal";

export const metadata = {
  title: "Evaluation & Scoring Sheet | Events",
  description: "Official judging and evaluation portal for event teams & innovators",
  robots: {
    index: false,
    follow: false,
  },
};

export default function EvaluatePage() {
  return (
    <Suspense
      fallback={
        <div className="eval-container eval-centered">
          <div className="eval-card eval-loading-box">
            <div className="eval-spinner" />
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginTop: "1rem", color: "#f8fafc" }}>
              Loading Evaluation Workspace...
            </h2>
          </div>
        </div>
      }
    >
      <EvaluatorPortal />
    </Suspense>
  );
}
