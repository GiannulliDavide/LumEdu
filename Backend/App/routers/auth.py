from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from .. import models, schemas
from ..database import get_db
from ..security import verifica_password

router = APIRouter(prefix="/auth", tags=["Autenticazione e Istituti"])


@router.get(
    "/istituti/suggerimenti",
    response_model=list[schemas.IstitutoOut],
)
def suggerisci_istituti(
    q: str = Query(
        default="",
        description="Testo digitato nel campo e-mail o parte del dominio scolastico",
    ),
    db: Session = Depends(get_db),
):
    testo = q.strip().lower()
    dominio_parziale = testo.split("@")[-1].strip() if "@" in testo else testo

    query = db.query(models.Istituto)
    if dominio_parziale:
        query = query.filter(
            models.Istituto.dominio_email.ilike(f"%{dominio_parziale}%")
        )

    return query.order_by(models.Istituto.nome).limit(10).all()