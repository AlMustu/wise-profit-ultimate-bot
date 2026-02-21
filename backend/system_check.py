import os
import sys
import ast
import pkg_resources
import importlib.util

def get_imports_from_file(filepath):
    """Parses a python file and returns a set of imported module names."""
    with open(filepath, 'r', encoding='utf-8') as f:
        try:
            tree = ast.parse(f.read())
        except Exception as e:
            print(f"Syntax Error in {filepath}: {e}")
            return set()
            
    imports = set()
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                imports.add(alias.name.split('.')[0])
        elif isinstance(node, ast.ImportFrom):
            if node.module:
                imports.add(node.module.split('.')[0])
    return imports

def check_system_dependencies(root_dir):
    """Scans all python files and checks if dependencies are installed."""
    all_imports = set()
    
    print(f"Scanning {root_dir} for imports...")
    for subdir, _, files in os.walk(root_dir):
        for file in files:
            if file.endswith('.py'):
                filepath = os.path.join(subdir, file)
                all_imports.update(get_imports_from_file(filepath))
                
    # Filter out standard library and local app imports
    # This is a heuristic; stdlib check is better done via checking importlib
    # filtering 'app' since that's our local package
    external_imports = {imp for imp in all_imports if imp not in ['app', 'main', 'config', 'os', 'sys', 'logging', 'asyncio', 'json', 'datetime', 'time', 'random', 'typing', 'math', 're', 'ast', 'shutil', 'pathlib', 'abc', 'enum', 'copy', 'traceback']}
    
    missing_packages = []
    
    print(f"Checking {len(external_imports)} external imports...")
    for module_name in external_imports:
        # Special mapping for known package name differences
        pkg_name = module_name
        if module_name == 'sklearn': pkg_name = 'scikit-learn'
        if module_name == 'cv2': pkg_name = 'opencv-python'
        if module_name == 'talib': pkg_name = 'TA-Lib'
        
        # Check if importable
        spec = importlib.util.find_spec(module_name)
        if spec is None:
            # Double check with pkg_resources as fallback (some packages are weird)
            try:
                pkg_resources.get_distribution(module_name)
            except:
                missing_packages.append(module_name)
                print(f"[MISSING]: {module_name}")
        else:
            print(f"[OK]: {module_name}")
            
    return missing_packages

if __name__ == "__main__":
    scan_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'app')
    missing = check_system_dependencies(scan_dir)
    
    if missing:
        print("\nSUMMARY OF MISSING DEPENDENCIES:")
        print("--------------------------------")
        for pkg in missing:
            print(pkg)
            
        print("\nRecommended Install Command:")
        print(f"pip install {' '.join(missing)}")
    else:
        print("\nAll dependencies appear to be satisfied.")
