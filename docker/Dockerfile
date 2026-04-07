FROM node:20-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    python3 python3-pip curl bash && \
    ln -sf /usr/bin/python3 /usr/bin/python && \
    apt-get clean && rm -rf /var/lib/apt/lists/*

RUN npm install -g nodemon

WORKDIR /workspace

CMD ["bash"]
