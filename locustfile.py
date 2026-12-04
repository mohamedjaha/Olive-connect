# OliveConnect — test de charge Locust (J4, rôle C — Auto/Qualité)
#
# Simule des visiteurs anonymes du site public : consultation de la carte,
# page d'accueil et vérifications de santé. L'API privée (données des
# agriculteurs) n'est pas chargée : les données des utilisateurs ne doivent
# jamais être martelées pendant un test.
#
# Lancement (depuis la machine de test, jamais depuis la VM) :
#   python -m locust -f locustfile.py --headless -u 200 -r 20 -t 60s \
#     --host https://oliveconnect-fedi.swedencentral.cloudapp.azure.com \
#     --csv ../results/locust

import time
from locust import HttpUser, task, between


class Visiteur(HttpUser):
    wait_time = between(1, 3)

    def on_start(self):
        # Certificat auto-signé : désactiver la vérification locale.
        self.client.verify = False

    @task(6)
    def carte(self):
        with self.client.get(
            "/api/public/carte/vergers", name="carte publique", catch_response=True
        ) as reponse:
            if reponse.status_code == 200:
                reponse.success()
            else:
                reponse.failure(f"carte : {reponse.status_code}")

    @task(3)
    def accueil(self):
        with self.client.get("/", name="page d'accueil", catch_response=True) as reponse:
            if reponse.status_code == 200:
                reponse.success()
            else:
                reponse.failure(f"accueil : {reponse.status_code}")

    @task(1)
    def sante(self):
        self.client.get("/actuator/health", name="santé")
