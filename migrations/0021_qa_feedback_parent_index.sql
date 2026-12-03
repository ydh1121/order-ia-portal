-- Active review pages look up decisions for the parent opinions present on the page.
CREATE INDEX IF NOT EXISTS qa_feedback_parent ON qa_review_events (
  release, json_array(json_extract(data,'$.parent.origin'),json_extract(data,'$.parent.id')), cursor
) WHERE kind='feedback';
