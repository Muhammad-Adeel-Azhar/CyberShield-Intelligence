import ModulePage from "@/components/ModulePage";

export default function Page() {
  return (
    <ModulePage
      title="Model Comparison"
      description="Compare the six evaluated classifiers using the research validation metrics."
      eyebrow="CLASSIFIER COMPARISON"
      icon="comparison"
      scope="Connect the existing model_comparison_validation.csv results and the Streamlit model-comparison calculations. Average Precision is the primary metric for the imbalanced task."
    />
  );
}
