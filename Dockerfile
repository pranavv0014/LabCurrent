FROM python:3.14-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && mkdir /state && chown 10001 /state
COPY stability19.py app.py demo.html demo.js index.html ui.js flow.js vendor.js THIRD-PARTY.txt style.css ./
ENV LAB_CONTAINER=1 LAB_STATE=/state OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
USER 10001
CMD ["python","app.py"]



