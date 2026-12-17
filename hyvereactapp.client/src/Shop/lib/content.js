import { useEffect, useState } from 'react';
import axios from 'axios';

/*
  The home page / footer / "Our story" texts and pictures (Dashboard → Store → Homepage).
  Loaded once per visit and shared by every component.

    const content = useSiteContent();     // {} while loading, then { heroTitle, storyText, ... }
*/
let request = null;
let cached = null;

export const loadSiteContent = () => {
    request ??= axios.get('/api/Store/Content')
        .then((r) => (cached = r.data || {}))
        .catch(() => { request = null; return {}; });
    return request;
};

export function useSiteContent() {
    const [content, setContent] = useState(cached || {});
    useEffect(() => {
        if (cached) return undefined;
        let alive = true;
        loadSiteContent().then((c) => alive && setContent(c));
        return () => { alive = false; };
    }, []);
    return content;
}

// "First paragraph\n\nSecond paragraph" → ['First paragraph', 'Second paragraph']
export const paragraphs = (text) => (text || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
