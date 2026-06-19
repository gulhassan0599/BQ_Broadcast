import os
import re
import time
import logging
import threading
import xml.etree.ElementTree as ET
import html
from datetime import datetime
import requests
from flask import Flask, jsonify, render_template, request

# Setup logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

app = Flask(__name__)

# Cache configuration
CACHE_DURATION = 600  # 10 minutes
cache_data = None
cache_timestamp = 0
cache_lock = threading.Lock()

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
ATOM_NS = "{http://www.w3.org/2005/Atom}"

def clean_html_to_text(html_content):
    """
    Strips HTML tags and normalizes spacing/entities to create clean plain text.
    """
    if not html_content:
        return ""
    # Strip HTML tags
    text = re.sub(r'<[^>]+>', ' ', html_content)
    # Decode HTML entities (e.g., &amp; -> &, &quot; -> ")
    text = html.unescape(text)
    # Collapse multiple whitespaces/newlines into a single space
    text = re.sub(r'\s+', ' ', text)
    return text.strip()

def parse_release_notes(xml_content):
    """
    Parses Google Cloud BigQuery RSS feed XML.
    Each entry typically groups multiple release updates under a date.
    We split each entry by <h3> tags to extract individual updates.
    """
    root = ET.fromstring(xml_content)
    entries = root.findall(f'.//{ATOM_NS}entry')
    
    parsed_updates = []
    
    for entry in entries:
        title_el = entry.find(f'{ATOM_NS}title')
        updated_el = entry.find(f'{ATOM_NS}updated')
        id_el = entry.find(f'{ATOM_NS}id')
        content_el = entry.find(f'{ATOM_NS}content')
        
        date_str = title_el.text.strip() if title_el is not None else "Unknown Date"
        updated_str = updated_el.text.strip() if updated_el is not None else ""
        entry_id = id_el.text.strip() if id_el is not None else ""
        content_html = content_el.text if content_el is not None else ""
        
        # ID prefix from entry's Atom tag (e.g., "tag:google.com,2016:bigquery-release-notes#June_17_2026")
        id_prefix = entry_id.split('#')[-1] if '#' in entry_id else re.sub(r'[^a-zA-Z0-9]', '_', date_str)
        
        # Split by <h3>...</h3> to get categories and body HTML
        parts = re.split(r'<h3>(.*?)</h3>', content_html)
        
        # If there's no <h3>, treat the whole content as one Announcement
        if len(parts) <= 1:
            if content_html.strip():
                plain_text = clean_html_to_text(content_html)
                parsed_updates.append({
                    "id": f"bq-{id_prefix}-announcement-0",
                    "date": date_str,
                    "updated": updated_str,
                    "category": "Announcement",
                    "html": content_html.strip(),
                    "text": plain_text
                })
            continue
            
        item_index = 0
        # re.split with <h3>(.*?)</h3> yields:
        # parts[0]: text before first <h3> (usually empty)
        # parts[1]: content of first <h3> (e.g. "Feature")
        # parts[2]: HTML content after first <h3> and before second <h3>
        # and so on...
        for idx in range(1, len(parts), 2):
            category = parts[idx].strip()
            item_html = parts[idx+1].strip() if idx+1 < len(parts) else ""
            
            if not item_html and not category:
                continue
                
            plain_text = clean_html_to_text(item_html)
            
            # Format category to standard title case (e.g., "Feature", "Issue", "Deprecation")
            category_title = category.capitalize()
            
            unique_id = f"bq-{id_prefix}-{category_title.lower()}-{item_index}"
            item_index += 1
            
            parsed_updates.append({
                "id": unique_id,
                "date": date_str,
                "updated": updated_str,
                "category": category_title,
                "html": item_html,
                "text": plain_text
            })
            
    return parsed_updates

def get_feed_data(force_refresh=False):
    """
    Fetches XML from Google Cloud Feed with in-memory caching.
    """
    global cache_data, cache_timestamp
    
    current_time = time.time()
    
    with cache_lock:
        if not force_refresh and cache_data is not None and (current_time - cache_timestamp) < CACHE_DURATION:
            logger.info("Serving BigQuery release notes from cache")
            return cache_data, cache_timestamp, False
            
        logger.info(f"Fetching fresh feed from {FEED_URL}")
        try:
            headers = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
            response = requests.get(FEED_URL, headers=headers, timeout=15)
            response.raise_for_status()
            
            # Parse XML feed
            updates = parse_release_notes(response.content)
            
            # Update cache
            cache_data = updates
            cache_timestamp = current_time
            return cache_data, cache_timestamp, True
            
        except Exception as e:
            logger.error(f"Error fetching/parsing feed: {e}")
            # If fetch fails but we have cached data, fallback to cache (even if expired)
            if cache_data is not None:
                logger.warning("Fetch failed. Falling back to expired cache.")
                return cache_data, cache_timestamp, False
            raise e

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/updates')
def api_updates():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        updates, timestamp, refreshed = get_feed_data(force_refresh)
        
        # Convert timestamp to standard ISO 8601 for frontend consumption
        cached_at_str = datetime.fromtimestamp(timestamp).strftime('%Y-%m-%d %H:%M:%S')
        
        return jsonify({
            "status": "success",
            "count": len(updates),
            "refreshed": refreshed,
            "cached_at": cached_at_str,
            "updates": updates
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": f"Could not fetch release notes: {str(e)}"
        }), 500

if __name__ == '__main__':
    # Run server locally on port 5000
    app.run(host='127.0.0.1', port=5000, debug=True)
