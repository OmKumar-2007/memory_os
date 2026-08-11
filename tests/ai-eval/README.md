# MemoryOS — AI Evaluation Dataset

Synthetic test cases for evaluating the AI pipeline.

## Schema

Each test case has:

```json
{
  "id": "case-001",
  "input": {
    "sourceType": "manual",
    "text": "I just got the internship offer from OpenAI!",
    "occurredAt": "2026-08-06T14:32:00Z"
  },
  "expected": {
    "eventType": "achievement",
    "importance": ">=0.7",
    "memoryDecision": "important",
    "entities": [
      { "name": "OpenAI", "type": "organization" }
    ],
    "should_remember": true
  }
}
```

## Metrics

| Metric | Description |
|--------|-------------|
| `event_extraction_accuracy` | Did the LLM extract an event of the correct type? |
| `entity_accuracy` | Were the expected entities identified? |
| `temporal_accuracy` | Was the timestamp correctly extracted? |
| `retrieval_recall` | For a given query, were the right memories returned? |
| `hallucination_rate` | Did the chat system invent unsupported content? |
| `importance_ranking` | Were important events ranked higher than trivial ones? |
