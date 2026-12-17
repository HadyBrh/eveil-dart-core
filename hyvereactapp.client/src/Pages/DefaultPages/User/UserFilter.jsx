import {
    TextField, FormControl, Autocomplete, Checkbox, Button
} from '@mui/material';
import { LocalizationProvider, DatePicker } from '@mui/x-date-pickers';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import CheckBoxOutlineBlankIcon from '@mui/icons-material/CheckBoxOutlineBlank';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import { useTranslation } from "react-i18next";

const icon = <CheckBoxOutlineBlankIcon fontSize="small" />;
const checkedIcon = <CheckBoxIcon fontSize="small" />;

const UserFilter = ({ filterData, setFilterData, auxData, onApply, onClear, onClose }) => {
    const { t } = useTranslation();

    return (
        <div className="row mb-3">
            <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
                <TextField
                    fullWidth
                    label={t('FULL_NAME')}
                    value={filterData.fullName}
                    onChange={(e) => setFilterData({ ...filterData, fullName: e.target.value })}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
                <TextField
                    fullWidth
                    label={t('EMAIL')}
                    type="email"
                    value={filterData.email}
                    onChange={(e) => setFilterData({ ...filterData, email: e.target.value })}
                />
            </div>

            <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
                <LocalizationProvider dateAdapter={AdapterDayjs}>
                    <DatePicker
                        format="DD/MM/YYYY"
                        label={t('DATE_OF_BIRTH')}
                        value={filterData.dateOfBirth}
                        onChange={(date) => setFilterData({ ...filterData, dateOfBirth: date })}
                        disableFuture
                        slotProps={{
                            textField: {
                                fullWidth: true,
                            },
                        }}
                    />
                </LocalizationProvider>
            </div>

            <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
                <FormControl fullWidth>
                    <Autocomplete
                        id="select-country"
                        options={auxData.countries}
                        getOptionLabel={(option) => option.name}
                        value={auxData.countries?.find(c => c.id === filterData.countryId) || null}
                        onChange={(e, value) => setFilterData({ ...filterData, countryId: value?.id })}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderOption={(props, option) => (
                            <li key={option.id} {...props}>{option.name}</li>
                        )}
                        renderInput={(params) => (
                            <TextField {...params} label={t('COUNTRY')} />
                        )}
                    />
                </FormControl>
            </div>

            <div className="mt-3 col-sm-12 col-md-12 col-lg-12">
                <TextField
                    fullWidth
                    label={t('PHONE_NUMBER')}
                    value={filterData.phoneNumber}
                    onChange={(e) => setFilterData({ ...filterData, phoneNumber: e.target.value })}
                />
            </div>

            <div className="mt-3 col-12">
                <FormControl fullWidth>
                    <Autocomplete
                        multiple
                        id="checkboxes-tags-roles"
                        options={auxData.roles || []}
                        disableCloseOnSelect
                        getOptionLabel={(option) => option.name}
                        value={filterData?.selectedRolesObjects || []}
                        onChange={(e, newValue) => {
                            setFilterData({
                                ...filterData,
                                selectedRolesObjects: newValue,
                                roles: newValue.map(r => r.name)
                            });
                        }}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderOption={(props, option, { selected }) => (
                            <li {...props}>
                                <Checkbox
                                    icon={icon}
                                    checkedIcon={checkedIcon}
                                    style={{ marginRight: 8 }}
                                    checked={selected}
                                />
                                {option.name}
                            </li>
                        )}
                        renderInput={(params) => (
                            <TextField {...params} label={t('ROLES')} placeholder={t('SEARCH_ROLES')} />
                        )}
                    />
                </FormControl>
            </div>

            <div className="mt-4 col-12 d-flex justify-content-end gap-2">
                <Button
                    variant="contained"
                    fullWidth
                    color="error"
                    onClick={() => {
                        onClear();
                        onClose();
                    }}
                >
                    {t('CLEAR')}
                </Button>

                <Button
                    fullWidth
                    variant="contained"
                    onClick={() => {
                        onApply();
                        onClose();
                    }}>
                    {t('APPLY')}
                </Button>
            </div>

        </div>
    );
}

export default UserFilter;