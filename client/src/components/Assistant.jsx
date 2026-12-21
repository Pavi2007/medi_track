import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import './Assistant.css';

const MAX_QUESTION_LENGTH = 500;
const SECTION_LABELS = {
  uses: 'indications and uses',
  sideEffects: 'adverse reactions and side effects',
  precautions: 'warnings and precautions',
};

function decodeHtmlEntities(value) {
  const namedEntities = {
    amp: '&',
    apos: "'",
    gt: '>',
    lt: '<',
    nbsp: '\u00a0',
    quot: '"',
  };
  let decoded = String(value || '');

  for (let pass = 0; pass < 2; pass += 1) {
    decoded = decoded.replace(
      /&(#x[\da-f]+|#\d+|amp|apos|gt|lt|nbsp|quot);/gi,
      (entity, value) => {
        if (value[0] !== '#') {
          return namedEntities[value.toLowerCase()] || entity;
        }

        const codePoint = value[1].toLowerCase() === 'x'
          ? Number.parseInt(value.slice(2), 16)
          : Number.parseInt(value.slice(1), 10);
        return Number.isInteger(codePoint) && codePoint >= 0 &&
          codePoint <= 0x10ffff
          ? String.fromCodePoint(codePoint)
          : entity;
      }
    );
  }

  return decoded.replace(/\\(.)/g, (escaped, character) =>
    '\\`*_{}[]()#+-.!|>~'.includes(character) ? character : escaped
  );
}

function renderInlineMarkdown(text, keyPrefix) {
  const tokens = text.split(
    /(\*\*[\s\S]+?\*\*|__[\s\S]+?__|`[^`]+`|\*[^*]+\*|_[^_]+_)/g
  );

  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    if (
      (token.startsWith('**') && token.endsWith('**')) ||
      (token.startsWith('__') && token.endsWith('__'))
    ) {
      return <strong key={key}>{token.slice(2, -2)}</strong>;
    }
    if (token.startsWith('`') && token.endsWith('`')) {
      return <code key={key}>{token.slice(1, -1)}</code>;
    }
    if (
      (token.startsWith('*') && token.endsWith('*')) ||
      (token.startsWith('_') && token.endsWith('_'))
    ) {
      return <em key={key}>{token.slice(1, -1)}</em>;
    }
    return token;
  });
}

function AssistantMarkdown({ content }) {
  const lines = decodeHtmlEntities(content).split(/\r?\n/);
  const blocks = [];
  let paragraph = [];
  let listItems = [];
  let listType = '';

  const flushParagraph = () => {
    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', text: paragraph.join(' ') });
      paragraph = [];
    }
  };
  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: listType, items: listItems });
      listItems = [];
      listType = '';
    }
  };

  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      return;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({
        type: 'heading',
        level: Math.min(heading[1].length + 1, 6),
        text: heading[2],
      });
      return;
    }

    const unorderedItem = trimmed.match(/^[-*+]\s+(.+)$/);
    const orderedItem = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (unorderedItem || orderedItem) {
      flushParagraph();
      const currentListType = unorderedItem ? 'ul' : 'ol';
      if (listType && listType !== currentListType) {
        flushList();
      }
      listType = currentListType;
      listItems.push(unorderedItem?.[1] || orderedItem[1]);
      return;
    }

    flushList();
    paragraph.push(trimmed);
  });

  flushParagraph();
  flushList();

  return (
    <div className="assistant-rich-content">
      {blocks.map((block, index) => {
        if (block.type === 'paragraph') {
          return (
            <p key={`paragraph-${index}`}>
              {renderInlineMarkdown(block.text, `paragraph-${index}`)}
            </p>
          );
        }
        if (block.type === 'heading') {
          const Heading = `h${block.level}`;
          return (
            <Heading key={`heading-${index}`}>
              {renderInlineMarkdown(block.text, `heading-${index}`)}
            </Heading>
          );
        }

        const List = block.type;
        return (
          <List key={`list-${index}`}>
            {block.items.map((item, itemIndex) => (
              <li key={`list-${index}-item-${itemIndex}`}>
                {renderInlineMarkdown(item, `list-${index}-item-${itemIndex}`)}
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}

function Assistant() {
  const [medicines, setMedicines] = useState([]);
  const [selectedMedicineId, setSelectedMedicineId] = useState('');
  const [question, setQuestion] = useState('');
  const [conversation, setConversation] = useState([]);
  const [confirmation, setConfirmation] = useState(null);
  const [selectedSetId, setSelectedSetId] = useState('');
  const [confirmedSetId, setConfirmedSetId] = useState('');
  const [isLoadingMedicines, setIsLoadingMedicines] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadMedicines = async () => {
      try {
        const result = await apiRequest('GET', '/medicines');
        if (result.error) {
          throw new Error(result.error);
        }
        if (!Array.isArray(result.data?.medicines)) {
          throw new Error('The medicines response was invalid.');
        }

        setMedicines(result.data.medicines);
      } catch (loadError) {
        setError(loadError.message || 'Unable to load your medicines.');
      } finally {
        setIsLoadingMedicines(false);
      }
    };

    loadMedicines();
  }, []);

  const handleMedicineChange = (event) => {
    setSelectedMedicineId(event.target.value);
    setConversation([]);
    setConfirmation(null);
    setSelectedSetId('');
    setConfirmedSetId('');
    setError('');
  };

  const askAssistant = async (
    questionText,
    setId = '',
    includeUserMessage = true
  ) => {
    setError('');
    setIsSending(true);

    try {
      const body = {
        medicineId: selectedMedicineId,
        question: questionText,
      };
      if (setId) {
        body.confirmedSetId = setId;
      }

      const result = await apiRequest('POST', '/assistant/ask', body);
      if (result.error) {
        throw new Error(result.error);
      }
      if (!result.data?.success) {
        throw new Error(result.data?.message || 'The assistant request failed.');
      }

      const response = result.data;
      if (includeUserMessage) {
        setConversation((current) => [
          ...current,
          { role: 'user', text: questionText },
        ]);
      }

      if (response.needsConfirmation) {
        setConfirmation({
          question: questionText,
          message: response.message,
          candidates: Array.isArray(response.candidates)
            ? response.candidates
            : [],
        });
        setSelectedSetId('');
        setQuestion('');
        return;
      }

      setConversation((current) => [
        ...current,
        {
          role: 'assistant',
          text:
            response.answer ||
            'Reliable medicine information was not available for this question.',
          sources: Array.isArray(response.sources) ? response.sources : [],
        },
      ]);
      if (setId) {
        setConfirmedSetId(setId);
      }
      setConfirmation(null);
      setSelectedSetId('');
      setQuestion('');
    } catch (requestError) {
      setError(requestError.message || 'Unable to get an assistant response.');
    } finally {
      setIsSending(false);
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmedQuestion = question.trim();

    if (!selectedMedicineId) {
      setError('Select one of your medicines first.');
      return;
    }
    if (!trimmedQuestion) {
      setError('Enter a question about the selected medicine.');
      return;
    }
    if (trimmedQuestion.length > MAX_QUESTION_LENGTH) {
      setError(`Keep your question to ${MAX_QUESTION_LENGTH} characters or fewer.`);
      return;
    }

    askAssistant(trimmedQuestion, confirmedSetId);
  };

  const handleConfirmMedicine = () => {
    if (!confirmation || !selectedSetId) {
      setError('Choose the label that matches your medicine.');
      return;
    }

    askAssistant(confirmation.question, selectedSetId, false);
  };

  const handleCancelConfirmation = () => {
    setConfirmation(null);
    setSelectedSetId('');
    setError('');
  };

  return (
    <main className="assistant-page">
      <header className="assistant-heading">
        <p className="assistant-eyebrow">MEDICATION INFORMATION</p>
        <h1>AI Medicine Assistant</h1>
        <p>
          Ask questions about a medicine’s general uses, side effects, and
          precautions using verified label information.
        </p>
      </header>

      <section className="assistant-disclaimer" aria-label="Medical disclaimer">
        <strong>General information only</strong>
        <p>
          This assistant cannot diagnose, prescribe, or advise changing your
          dose or treatment duration. Follow your prescription and ask your
          doctor or pharmacist about personal decisions. Your question and the
          selected label information are sent to Groq for an explanation; avoid
          including unrelated personal details.
        </p>
      </section>

      {error && (
        <p className="assistant-error" role="alert">
          {error}
        </p>
      )}

      {isLoadingMedicines ? (
        <p className="assistant-state">Loading your medicines...</p>
      ) : medicines.length === 0 ? (
        <p className="assistant-state">
          No medicines are available in your account yet. Add a medicine before
          asking the assistant about it.
        </p>
      ) : (
        <>
          <label className="assistant-medicine-label" htmlFor="assistant-medicine">
            Select a medicine
          </label>
          <select
            id="assistant-medicine"
            className="assistant-medicine-select"
            value={selectedMedicineId}
            onChange={handleMedicineChange}
            disabled={isSending}
          >
            <option value="">Choose one of your medicines</option>
            {medicines.map((medicine) => (
              <option key={medicine._id} value={medicine._id}>
                {medicine.name} — {medicine.dosage}
              </option>
            ))}
          </select>

          <section className="assistant-conversation" aria-live="polite">
            {conversation.length === 0 && !confirmation && (
              <div className="assistant-empty">
                <span className="assistant-empty-icon" aria-hidden="true">?</span>
                <h2>What would you like to know?</h2>
                <p>
                  Select a medicine, then ask about general information found
                  in its medicine label.
                </p>
              </div>
            )}

            {conversation.map((message, index) => (
              <article
                className={`assistant-message ${message.role}`}
                key={`${message.role}-${index}`}
              >
                <span className="assistant-message-label">
                  {message.role === 'user' ? 'You' : 'Medicine information'}
                </span>
                {message.role === 'assistant' ? (
                  <AssistantMarkdown content={message.text} />
                ) : (
                  <p>{message.text}</p>
                )}
                {message.sources?.map((source) => (
                  <div className="assistant-source" key={source.url}>
                    <span>
                      Source: {source.name}
                      {source.title ? ` — ${source.title}` : ''}
                      {source.publishedDate
                        ? ` (published ${source.publishedDate})`
                        : ''}
                    </span>
                    <strong
                      className={
                        source.matchType === 'exactBrand'
                          ? 'assistant-match-exact'
                          : 'assistant-match-ingredient'
                      }
                    >
                      {source.matchType === 'exactBrand'
                        ? 'Exact brand/product match'
                        : 'Active ingredient match only — not the exact selected brand'}
                    </strong>
                    {source.matchMessage && <span>{source.matchMessage}</span>}
                    {source.ingredientNames?.length > 0 && (
                      <span>
                        RxNorm-verified active ingredient
                        {source.ingredientNames.length > 1 ? 's' : ''}:{' '}
                        {source.ingredientNames.join(', ')}
                      </span>
                    )}
                    {source.sections?.length > 0 && (
                      <span>
                        Sections:{' '}
                        {source.sections
                          .map((section) => SECTION_LABELS[section] || section)
                          .join(', ')}
                      </span>
                    )}
                    {source.unavailableSections?.length > 0 && (
                      <span>
                        Could not verify:{' '}
                        {source.unavailableSections
                          .map((section) => SECTION_LABELS[section] || section)
                          .join(', ')}
                      </span>
                    )}
                    {source.url && (
                      <a href={source.url} target="_blank" rel="noreferrer">
                        View medicine label
                      </a>
                    )}
                  </div>
                ))}
              </article>
            ))}
          </section>

          {confirmation && (
            <section className="assistant-confirmation">
              <h2>Confirm the medicine label</h2>
              <p>{confirmation.message}</p>
              <p className="assistant-confirmation-help">
                Check the product name and strength against your package. If
                none match, cancel and confirm the medicine name with your
                pharmacist.
              </p>
              <div className="assistant-candidate-list">
                {confirmation.candidates.map((candidate) => (
                  <label
                    className="assistant-candidate"
                    key={candidate.setId}
                  >
                    <input
                      type="radio"
                      name="daily-med-label"
                      value={candidate.setId}
                      checked={selectedSetId === candidate.setId}
                      onChange={() => setSelectedSetId(candidate.setId)}
                    />
                    <span>
                      <strong>{candidate.title}</strong>
                      <small
                        className={
                          candidate.matchType === 'exactBrand'
                            ? 'assistant-match-exact'
                            : 'assistant-match-ingredient'
                        }
                      >
                        {candidate.matchType === 'exactBrand'
                          ? 'Exact brand/product match'
                          : 'Active ingredient match only — not the exact selected brand'}
                      </small>
                      {candidate.matchMessage && (
                        <small>{candidate.matchMessage}</small>
                      )}
                      {candidate.ingredientNames?.length > 0 && (
                        <small>
                          RxNorm-verified ingredient
                          {candidate.ingredientNames.length > 1 ? 's' : ''}:{' '}
                          {candidate.ingredientNames.join(', ')}
                        </small>
                      )}
                      {candidate.publishedDate && (
                        <small>Published {candidate.publishedDate}</small>
                      )}
                    </span>
                  </label>
                ))}
              </div>
              <div className="assistant-confirmation-actions">
                <button
                  type="button"
                  className="assistant-secondary-button"
                  disabled={isSending}
                  onClick={handleCancelConfirmation}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="assistant-primary-button"
                  disabled={isSending || !selectedSetId}
                  onClick={handleConfirmMedicine}
                >
                  {isSending ? 'Checking label...' : 'Confirm and continue'}
                </button>
              </div>
            </section>
          )}

          <form className="assistant-question-form" onSubmit={handleSubmit}>
            <label htmlFor="assistant-question">Your question</label>
            <textarea
              id="assistant-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              maxLength={MAX_QUESTION_LENGTH}
              placeholder="Ask about general uses, common side effects, or precautions..."
              rows="3"
              disabled={isSending || Boolean(confirmation)}
            />
            <div className="assistant-question-footer">
              <span>
                {question.length}/{MAX_QUESTION_LENGTH}
              </span>
              <button
                type="submit"
                className="assistant-primary-button"
                disabled={
                  isSending ||
                  isLoadingMedicines ||
                  !selectedMedicineId ||
                  Boolean(confirmation)
                }
              >
                {isSending ? 'Checking information...' : 'Ask assistant'}
              </button>
            </div>
          </form>
        </>
      )}
    </main>
  );
}

export default Assistant;
