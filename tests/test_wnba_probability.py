import numpy as np

from projects.wnba_success.probability import positive_probability


class Classifier:
    classes_ = [1, 0]

    def predict_proba(self, features):
        return np.array([[.27, .73]])


def test_probability_uses_positive_class_order():
    assert positive_probability(Classifier(), None) == .27


def test_unavailable_probability_never_uses_decision_score_or_invents_value():
    class ScoreOnly:
        classes_ = [0, 1]
        def decision_function(self, x):
            return np.array([2.0])
    assert positive_probability(ScoreOnly(), None) is None
    classifier = Classifier()
    classifier.predict_proba = lambda x: np.array([[float("nan"), 1]])
    assert positive_probability(classifier, None) is None
