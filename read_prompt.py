import zipfile
import re
import sys
import os

def read_docx(file_path):
    try:
        if not os.path.exists(file_path):
            return f"Error: File not found at {file_path}"
            
        with zipfile.ZipFile(file_path) as docx:
            xml_content = docx.read('word/document.xml').decode('utf-8')
            # Very basic XML tag stripping
            text = re.sub('<[^<]+?>', '', xml_content)
            return text
    except Exception as e:
        return f"Error reading docx: {e}"

if __name__ == "__main__":
    path = r"d:\Wise Profit\Wise Profit Ultimate bot\Most Powerful better than Institutional Trading & Investment System Prompt.docx"
    sys.stdout.reconfigure(encoding='utf-8')
    print(read_docx(path))
