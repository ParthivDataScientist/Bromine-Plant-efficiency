"""
Test Gemini API with both google.generativeai SDK and direct REST requests
"""
import sys
import os

def test_gemini_key(api_key):
    print(f"Testing API Key: {api_key[:6]}...{api_key[-4:] if len(api_key) > 10 else ''}")
    
    # 1. Try google.generativeai SDK
    try:
        import google.generativeai as genai
        genai.configure(api_key=api_key)
        for m in genai.list_models():
            if 'generateContent' in m.supported_generation_methods:
                print(f"  [SDK] Found supported model: {m.name}")
        
        model = genai.GenerativeModel('gemini-1.5-flash')
        resp = model.generate_content("Hello, respond with 'OK'")
        print(f"  [SDK SUCCESS] Response: {resp.text}")
        return True
    except Exception as e:
        print(f"  [SDK Failed]: {e}")

    # 2. Try direct REST API
    import requests
    for m_name in ['gemini-1.5-flash', 'gemini-1.5-pro', 'gemini-2.0-flash', 'gemini-pro']:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{m_name}:generateContent?key={api_key}"
        payload = {"contents": [{"parts": [{"text": "Hello, respond with OK"}]}]}
        try:
            r = requests.post(url, json=payload, timeout=10)
            print(f"  [REST {m_name}] Status: {r.status_code}, Resp: {r.text[:120]}")
        except Exception as err:
            print(f"  [REST {m_name}] Error: {err}")

if __name__ == "__main__":
    if len(sys.argv) > 1:
        test_gemini_key(sys.argv[1])
    else:
        print("Usage: python test_gemini_key.py YOUR_API_KEY")
