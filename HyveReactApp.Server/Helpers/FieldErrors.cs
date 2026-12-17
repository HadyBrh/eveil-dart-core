namespace HyveReactApp.Helpers
{
    /// <summary>
    /// Collects every problem of a form before answering, one message per field
    /// ("email" → "This email is already registered.", "phoneNumber" → …), so the person
    /// sees all of them at once, each under its own input — instead of one error per submit.
    /// Field names are the form's (camelCase) property names.
    /// Answer shape: { message, code: "VALIDATION_FAILED", errors: { field: message } }.
    /// </summary>
    public sealed class FieldErrors
    {
        private readonly Dictionary<string, string> _items = new(StringComparer.OrdinalIgnoreCase);

        /// <summary>Keeps the first message of a field (the most basic problem: missing → invalid → taken).</summary>
        public void Add(string field, string message)
        {
            if (!string.IsNullOrWhiteSpace(field) && !string.IsNullOrWhiteSpace(message) && !_items.ContainsKey(field))
                _items[field] = message;
        }

        public bool Has(string field) => _items.ContainsKey(field);
        public bool Any => _items.Count > 0;
        public IReadOnlyDictionary<string, string> Items => _items;

        /// <summary>The answer body. One problem → its own text; several → "Please fix the highlighted fields."</summary>
        public object ToResponse(string summaryWhenMany) => new
        {
            message = _items.Count == 1 ? _items.Values.First() : summaryWhenMany,
            code = "VALIDATION_FAILED",
            errors = _items,
        };
    }
}
