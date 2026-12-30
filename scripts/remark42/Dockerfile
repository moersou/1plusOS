FROM umputun/remark42:v1.19.0
RUN apk add --no-cache nginx
COPY nginx.conf xsrf.conf /etc/nginx/
USER app
RUN nginx -e stderr -t
USER root
CMD ["/bin/sh", "-ec", "nginx -e stderr && exec /srv/remark42 server"]
