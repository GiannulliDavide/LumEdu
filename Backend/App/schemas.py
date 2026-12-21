from pydantic import BaseModel, ConfigDict


class IstitutoOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    nome: str
    dominio_email: str


class LoginRequest(BaseModel):
    email: str
    password: str


class LoginResponse(BaseModel):
    id: int
    nome: str
    email: str
    ruolo: str
    istituto_attivo: IstitutoOut | None = None
    materie_attive: list[str] = []
    classe: str | None = None
    profilo_dsa: bool = False