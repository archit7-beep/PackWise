import requests
import sys

def main():
    try:
        url = "http://127.0.0.1:8000/api/v1/inspections"
        # Create a dummy image file
        with open("dummy.jpg", "wb") as f:
            f.write(b"dummy image content")
        
        with open("dummy.jpg", "rb") as f:
            files = {"files": ("dummy.jpg", f, "image/jpeg")}
            response = requests.post(url, files=files)
            
            print(f"Status Code: {response.status_code}")
            print(f"Response: {response.text}")
    except Exception as e:
        print(f"Request failed: {e}")

if __name__ == "__main__":
    main()
