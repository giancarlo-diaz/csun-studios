from fastapi import FastAPI

app = FastAPI(title="CSUN Studios API")


@app.get("/")
def root():
    return {"message": "Welcome to CSUN Studios"}


@app.get("/health")
def health_check():
    return {"status": "healthy"}
