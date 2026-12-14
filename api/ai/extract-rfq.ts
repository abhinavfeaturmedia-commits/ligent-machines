import { handleDocumentExtractionRequest } from '../../server/aiDocumentExtractor.js';
import { jsonResponse } from '../../server/security.js';

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === 'POST') {
      return handleDocumentExtractionRequest(request, 'rfq');
    }
    return jsonResponse({ error: 'Method not allowed' }, 405, {
      extraHeaders: { Allow: 'POST' },
    });
  },
};
