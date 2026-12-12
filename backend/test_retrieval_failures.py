import main


def test_call_gemini_simple_handles_none_response_text(monkeypatch):
    class EmptyResponse:
        text = None

    monkeypatch.setattr(
        main.client.models,
        "generate_content",
        lambda **kwargs: EmptyResponse(),
    )

    assert main.call_gemini_simple(["test prompt"]) is None

def test_call_gemini_simple_handles_whitespace_response(monkeypatch):
    class EmptyResponse:
        text = "  \n  "

    monkeypatch.setattr(
        main.client.models,
        "generate_content",
        lambda **kwargs: EmptyResponse(),
    )

    assert main.call_gemini_simple(["test prompt"]) is None

def test_chat_retrieval_failure_returns_error_without_calling_gemini(monkeypatch):
    def fail_retrieval(*args, **kwargs):
        raise RuntimeError("private retrieval error")

    def unexpected_gemini_call(*args, **kwargs):
        raise AssertionError("Gemini must not be called when retrieval fails")

    monkeypatch.setattr(main, "retrieve", fail_retrieval)
    monkeypatch.setattr(main, "check_risk", lambda message: (False, None))
    monkeypatch.setattr(main, "wants_draft", lambda message: False)
    monkeypatch.setattr(main, "call_gemini_structured", unexpected_gemini_call)

    result = main.grounded_reply("A general question", session_id="test-benign")

    assert result == {
        "error": (
            "The AI service is temporarily unavailable while retrieving "
            "reference material. Please try again shortly."
        )
    }


def test_high_risk_chat_preserves_emergency_banner_when_retrieval_fails(monkeypatch):
    def fail_retrieval(*args, **kwargs):
        raise RuntimeError("private retrieval error")

    monkeypatch.setattr(main, "retrieve", fail_retrieval)
    monkeypatch.setattr(main, "check_risk", lambda message: (True, "high"))
    monkeypatch.setattr(main, "wants_draft", lambda message: False)
    monkeypatch.setattr(main, "build_banner", lambda message: "Emergency support banner")

    result = main.grounded_reply(
        "I am in immediate danger",
        session_id="test-high-risk",
    )

    assert result["urgent"] is True
    assert result["emergency_banner"] == "Emergency support banner"
    assert "error" in result
    assert "reply" not in result


def test_claim_retrieval_failure_returns_check_failed(monkeypatch):
    def fail_retrieval(*args, **kwargs):
        raise RuntimeError("private retrieval error")

    def unexpected_gemini_call(*args, **kwargs):
        raise AssertionError("Gemini must not be called when retrieval fails")

    monkeypatch.setattr(main, "retrieve", fail_retrieval)
    monkeypatch.setattr(main, "call_gemini_structured", unexpected_gemini_call)

    result = main.check_claim("A claim to verify")

    assert result["verdict"] == "check_failed"
    assert result["sources"] == []
    assert "could not be verified" in result["explanation"].lower()
